import { useEffect, useRef, useState } from 'react'
import Alert from 'react-bootstrap/Alert'
import Button from 'react-bootstrap/Button'
import Card from 'react-bootstrap/Card'
import { Navigate } from 'react-router'
import { ApiError } from '../../../shared/lib/http.js'
import { ACCESS_PROFILES } from '../../../shared/lib/accessProfiles.js'
import { useDocumentTitle } from '../../../shared/lib/useDocumentTitle.js'
import { ConfirmModal } from '../../../shared/ui/ConfirmModal.jsx'
import { ErrorAlert } from '../../../shared/ui/ErrorAlert.jsx'
import { useAuth } from '../../auth/index.js'
import { AguardandoEmpresa } from '../components/AguardandoEmpresa.jsx'
import { DadosEmpresa } from '../components/DadosEmpresa.jsx'
import { FormularioEmpresa } from '../components/FormularioEmpresa.jsx'
import { useEmpresa } from '../hooks/useEmpresa.js'
import { useFormularioEmpresa } from '../hooks/useFormularioEmpresa.js'
import {
  useAlterarSituacaoEmpresa,
  useAtualizarEmpresa,
} from '../hooks/useMutacoesEmpresa.js'

const TEXTO_INATIVACAO =
  'Ao inativar a empresa, não será possível cadastrar clientes, fornecedores, produtos nem vendas até que uma empresa seja ativada.'

const MENSAGENS_SITUACAO = {
  versao:
    'Os dados da empresa foram alterados em outro acesso. Recarregue para ver a versão atual.',
  ativa:
    'Já existe uma empresa ativa. Inative-a antes de cadastrar ou reativar outra.',
  permissao: 'Você não tem permissão para alterar os dados da empresa.',
  indisponivel:
    'Não foi possível alterar a situação agora. Verifique sua conexão e tente novamente.',
}

function tipoDeFalhaSituacao(erro) {
  const code = erro instanceof ApiError ? erro.code : null
  if (code === 'VERSION_CONFLICT') return 'versao'
  if (code === 'COMPANY_ALREADY_ACTIVE') return 'ativa'
  if (erro instanceof ApiError && erro.status === 403) return 'permissao'
  return 'indisponivel'
}

/** Formulário em modo de edição; montado a cada "Editar", com os dados atuais. */
function EdicaoEmpresa({ empresa, aoConcluir, aoCancelar }) {
  const { definirEmpresa, recarregar } = useEmpresa()
  const atualizar = useAtualizarEmpresa()
  const formulario = useFormularioEmpresa({
    empresa,
    // A versão é a da empresa exibida; após "Recarregar dados", a recarregada.
    salvar: (dados) =>
      atualizar.mutateAsync({
        id: empresa.id,
        dados: { ...dados, versao: empresa.versao },
      }),
    aoSalvar: (atualizada) => {
      definirEmpresa(atualizada)
      aoConcluir()
    },
    recarregar,
  })
  const { setFocus } = formulario.form

  useEffect(() => {
    setFocus('razaoSocial')
  }, [setFocus])

  return (
    <FormularioEmpresa
      formulario={formulario}
      rotuloEnviar="Salvar"
      rotuloEnviando="Salvando…"
      aoCancelar={aoCancelar}
    />
  )
}

/** Inativar (com confirmação) e reativar a empresa: somente ADMIN. */
function SituacaoEmpresa({ empresa, aoAlterar }) {
  const { definirEmpresa, recarregar } = useEmpresa()
  const alterar = useAlterarSituacaoEmpresa()
  const [confirmando, setConfirmando] = useState(false)
  const [falha, setFalha] = useState(null)

  async function mudarSituacao(ativa) {
    if (alterar.isPending) return
    setFalha(null)
    try {
      const resposta = await alterar.mutateAsync({
        id: empresa.id,
        ativa,
        versao: empresa.versao,
      })
      setConfirmando(false)
      definirEmpresa(resposta)
      aoAlterar(
        ativa
          ? 'Empresa reativada.'
          : 'Empresa inativada. As telas de negócio ficam bloqueadas até que uma empresa seja ativada.',
      )
    } catch (erro) {
      setConfirmando(false)
      setFalha({ tipo: tipoDeFalhaSituacao(erro), ativa })
    }
  }

  let acao
  if (falha?.tipo === 'versao') {
    acao = {
      rotulo: 'Recarregar dados',
      aoClicar: () => recarregar().then(() => setFalha(null)),
    }
  } else if (falha?.tipo === 'indisponivel') {
    acao = {
      rotulo: 'Tentar novamente',
      aoClicar: () => mudarSituacao(falha.ativa),
      desabilitada: alterar.isPending,
    }
  }

  return (
    <>
      {falha && (
        <ErrorAlert acao={acao} className="mt-3">
          {MENSAGENS_SITUACAO[falha.tipo]}
        </ErrorAlert>
      )}

      {empresa.ativa ? (
        <Button
          type="button"
          variant="outline-danger"
          onClick={() => setConfirmando(true)}
        >
          Inativar
        </Button>
      ) : (
        <Button
          type="button"
          variant="primary"
          onClick={() => mudarSituacao(true)}
          disabled={alterar.isPending}
        >
          {alterar.isPending ? 'Reativando…' : 'Reativar'}
        </Button>
      )}

      <ConfirmModal
        show={confirmando}
        titulo="Inativar a empresa?"
        rotuloConfirmar="Inativar empresa"
        confirmando={alterar.isPending}
        aoConfirmar={() => mudarSituacao(false)}
        aoCancelar={() => setConfirmando(false)}
      >
        <p className="mb-0">{TEXTO_INATIVACAO}</p>
      </ConfirmModal>
    </>
  )
}

/**
 * Dados da empresa, rota /empresa (RF-FE-002, "Telas e rotas"). ADMIN edita,
 * inativa e reativa; os demais perfis veem os dados somente em leitura.
 */
export default function EmpresaPage() {
  useDocumentTitle('Empresa')
  const { usuario } = useAuth()
  const { estado, empresa, empresaInativada } = useEmpresa()
  const [editando, setEditando] = useState(false)
  const [mensagem, setMensagem] = useState(null)
  const botaoEditarRef = useRef(null)
  const voltarFocoRef = useRef(false)
  const ehAdmin = usuario?.perfil === ACCESS_PROFILES.ADMIN

  // Ao sair da edição, o foco volta ao botão Editar (RNF-FE-23).
  useEffect(() => {
    if (!editando && voltarFocoRef.current) {
      voltarFocoRef.current = false
      botaoEditarRef.current?.focus()
    }
  }, [editando])

  if (estado !== 'ativa' && !empresaInativada) {
    return ehAdmin ? (
      <Navigate to="/empresa/cadastro" replace />
    ) : (
      <AguardandoEmpresa />
    )
  }

  const atual = empresa ?? empresaInativada

  function sairDaEdicao(textoSucesso) {
    voltarFocoRef.current = true
    setEditando(false)
    setMensagem(textoSucesso ?? null)
  }

  return (
    <div className="container py-4 py-lg-5">
      <div className="row justify-content-center">
        <div className="col-lg-8">
          <h1>Empresa</h1>

          {mensagem && (
            <Alert
              variant="success"
              role="status"
              dismissible
              closeLabel="Fechar mensagem"
              onClose={() => setMensagem(null)}
              transition={false}
            >
              {mensagem}
            </Alert>
          )}

          {!atual.ativa && (
            <Alert variant="warning" role="status" transition={false}>
              <strong>Empresa inativa.</strong> As telas de negócio estão
              bloqueadas até que uma empresa seja ativada.
            </Alert>
          )}

          <Card className="shadow-sm">
            <Card.Body>
              {editando ? (
                <EdicaoEmpresa
                  empresa={atual}
                  aoConcluir={() =>
                    sairDaEdicao('Dados da empresa atualizados.')
                  }
                  aoCancelar={() => sairDaEdicao()}
                />
              ) : (
                <DadosEmpresa empresa={atual} />
              )}
            </Card.Body>
          </Card>

          {ehAdmin && !editando && (
            <div className="d-flex flex-column flex-sm-row gap-2 mt-3">
              {atual.ativa && (
                <Button
                  ref={botaoEditarRef}
                  type="button"
                  variant="primary"
                  onClick={() => {
                    setMensagem(null)
                    setEditando(true)
                  }}
                >
                  Editar
                </Button>
              )}
              <SituacaoEmpresa empresa={atual} aoAlterar={setMensagem} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

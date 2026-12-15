import { useState } from 'react'
import Card from 'react-bootstrap/Card'
import Spinner from 'react-bootstrap/Spinner'
import { Link, useNavigate, useParams } from 'react-router'
import { ApiError } from '../lib/http.js'
import { useDocumentTitle } from '../lib/useDocumentTitle.js'
import AcessoNegado from './AcessoNegado.jsx'
import { ErrorAlert } from './ErrorAlert.jsx'
import { StatusBadge } from './StatusBadge.jsx'

/** Formulário de edição; montado com o registro já carregado. */
function FormularioDeEdicao({
  cadastro,
  useFormulario,
  Formulario,
  registro,
  recarregar,
}) {
  const { textos, hooks } = cadastro
  const navigate = useNavigate()
  const atualizar = hooks.useAtualizar()
  // A versão lida fica fixa até "Recarregar dados": uma atualização do cache em
  // segundo plano nunca troca a versão por baixo do formulário, senão um novo
  // "Salvar" depois de um conflito sobrescreveria a alteração do outro acesso.
  const [versaoLida, setVersaoLida] = useState(registro.versao)
  const formulario = useFormulario({
    textos,
    registro,
    salvar: (dados) =>
      atualizar.mutateAsync({
        id: registro.id,
        dados: { ...dados, versao: versaoLida },
      }),
    aoSalvar: () =>
      navigate(textos.rota, {
        state: { mensagemSucesso: textos.atualizado },
      }),
    recarregar: async () => {
      const atual = await recarregar()
      if (atual) setVersaoLida(atual.versao)
      return atual
    },
  })

  if (formulario.envio.falha?.tipo === 'permissao') return <AcessoNegado />

  return (
    <Formulario
      textos={textos}
      formulario={formulario}
      rotuloEnviar="Salvar alterações"
      rotuloEnviando="Salvando…"
      edicao
    />
  )
}

function NaoEncontrado({ textos }) {
  useDocumentTitle(textos.naoEncontrado)
  return (
    <div className="container py-5 text-center">
      <h1>{textos.naoEncontrado}</h1>
      <p className="text-body-secondary">{textos.naoEncontradoDetalhe}</p>
      <Link to={textos.rota}>{textos.voltar}</Link>
    </div>
  )
}

/**
 * Tela de edição de um registro, ex.: /clientes/:id, /fornecedores/:id e
 * /catalogo/:id (RF-FE-003, RF-FE-004 e RF-FE-005, "Telas e rotas"): carrega o
 * registro, trata "... não encontrado" pelo código do recurso e mantém a
 * versão lida até "Recarregar dados".
 *
 * @param {object} props
 * @param {{textos: object, hooks: object}} props.cadastro
 * @param {(opcoes: object) => {envio: {falha: object|null}}} props.useFormulario
 * @param {import('react').ComponentType<object>} props.Formulario
 */
export function EdicaoDeRegistro({ cadastro, useFormulario, Formulario }) {
  const { textos, hooks } = cadastro
  useDocumentTitle(textos.tituloEditar)
  const { id } = useParams()
  const consulta = hooks.useDetalhe(id)
  const erro = consulta.error

  if (erro instanceof ApiError) {
    // Id inexistente (404) ou malformado (400): "... não encontrado".
    if (erro.code === textos.codigos.naoEncontrado || erro.status === 400) {
      return <NaoEncontrado textos={textos} />
    }
    if (erro.status === 403) return <AcessoNegado />
  }

  return (
    <div className="container py-4 py-lg-5">
      <div className="row justify-content-center">
        <div className="col-lg-8">
          <Link to={textos.rota}>{textos.voltar}</Link>
          <h1 className="mt-2">{textos.tituloEditar}</h1>

          {consulta.isPending && (
            <div role="status" className="d-flex align-items-center gap-2">
              <Spinner animation="border" size="sm" aria-hidden="true" />
              <span>{textos.carregandoRegistro}</span>
            </div>
          )}

          {consulta.isError && (
            <ErrorAlert
              acao={{
                rotulo: 'Tentar novamente',
                aoClicar: () => consulta.refetch(),
              }}
            >
              {textos.falhaRegistro}
            </ErrorAlert>
          )}

          {consulta.isSuccess && (
            <>
              <p className="d-flex align-items-center gap-2">
                Situação: <StatusBadge ativo={consulta.data.ativo} />
              </p>
              <Card className="shadow-sm">
                <Card.Body>
                  <FormularioDeEdicao
                    cadastro={cadastro}
                    useFormulario={useFormulario}
                    Formulario={Formulario}
                    registro={consulta.data}
                    recarregar={async () => (await consulta.refetch()).data}
                  />
                </Card.Body>
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

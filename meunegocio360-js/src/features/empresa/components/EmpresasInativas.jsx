import { useState } from 'react'
import Button from 'react-bootstrap/Button'
import Card from 'react-bootstrap/Card'
import ListGroup from 'react-bootstrap/ListGroup'
import Spinner from 'react-bootstrap/Spinner'
import { formatarCnpj } from '../../../shared/lib/documentos.js'
import { ApiError } from '../../../shared/lib/http.js'
import { ErrorAlert } from '../../../shared/ui/ErrorAlert.jsx'
import { useEmpresasInativas } from '../hooks/useEmpresasInativas.js'
import { useAlterarSituacaoEmpresa } from '../hooks/useMutacoesEmpresa.js'

const MENSAGENS = {
  versao:
    'Os dados dessa empresa foram alterados em outro acesso. A lista foi atualizada; tente reativar de novo.',
  ativa:
    'Já existe uma empresa ativa. Inative-a antes de cadastrar ou reativar outra.',
  permissao: 'Você não tem permissão para alterar os dados da empresa.',
  indisponivel:
    'Não foi possível reativar a empresa agora. Verifique sua conexão e tente novamente.',
}

function tipoDeFalha(erro) {
  const code = erro instanceof ApiError ? erro.code : null
  if (code === 'VERSION_CONFLICT' || code === 'NOT_FOUND') return 'versao'
  if (code === 'COMPANY_ALREADY_ACTIVE') return 'ativa'
  if (erro instanceof ApiError && erro.status === 403) return 'permissao'
  return 'indisponivel'
}

/**
 * Empresas inativas com a ação Reativar, exibidas no primeiro cadastro quando
 * não há empresa ativa. Sem inativas, não ocupa espaço na tela.
 *
 * @param {{aoReativar: (empresa: object) => void}} props  recebe a empresa reativada
 */
export function EmpresasInativas({ aoReativar }) {
  const [pagina, setPagina] = useState(0)
  const consulta = useEmpresasInativas(pagina)
  const reativar = useAlterarSituacaoEmpresa()
  const [falha, setFalha] = useState(null)

  async function aoClicarReativar(empresa) {
    if (reativar.isPending) return
    setFalha(null)
    try {
      const resposta = await reativar.mutateAsync({
        id: empresa.id,
        ativa: true,
        versao: empresa.versao,
      })
      aoReativar(resposta)
    } catch (erro) {
      const tipo = tipoDeFalha(erro)
      setFalha(tipo)
      if (tipo === 'versao') consulta.refetch()
    }
  }

  if (consulta.isPending) {
    return (
      <div role="status" className="d-flex align-items-center gap-2 mb-4">
        <Spinner animation="border" size="sm" aria-hidden="true" />
        <span>Procurando empresas inativas…</span>
      </div>
    )
  }

  if (consulta.isError) {
    return (
      <ErrorAlert
        className="mb-4"
        acao={{
          rotulo: 'Tentar novamente',
          aoClicar: () => consulta.refetch(),
        }}
      >
        não foi possível consultar as empresas inativas. Você ainda pode
        cadastrar uma nova empresa abaixo.
      </ErrorAlert>
    )
  }

  const { content: empresas, totalElements, totalPages } = consulta.data
  if (totalElements === 0) return null

  return (
    <section aria-labelledby="inativas-titulo" className="mb-4">
      <h2 id="inativas-titulo" className="h4">
        Reativar uma empresa
      </h2>
      <p className="text-body-secondary">
        Existem empresas inativas. Reative uma delas ou cadastre uma nova
        empresa abaixo.
      </p>

      {falha && <ErrorAlert className="mb-3">{MENSAGENS[falha]}</ErrorAlert>}

      <Card className="shadow-sm">
        <ListGroup variant="flush" as="ul">
          {empresas.map((empresa) => {
            const reativando =
              reativar.isPending && reativar.variables?.id === empresa.id
            return (
              <ListGroup.Item
                as="li"
                key={empresa.id}
                className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-2 bg-transparent"
              >
                <div className="text-break">
                  <span className="fw-semibold d-block">
                    {empresa.nomeFantasia || empresa.razaoSocial}
                  </span>
                  <span className="text-body-secondary">
                    CNPJ {formatarCnpj(empresa.cnpj)}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => aoClicarReativar(empresa)}
                  disabled={reativar.isPending}
                  aria-label={`Reativar ${empresa.nomeFantasia || empresa.razaoSocial}`}
                >
                  {reativando ? 'Reativando…' : 'Reativar'}
                </Button>
              </ListGroup.Item>
            )
          })}
        </ListGroup>
      </Card>

      {totalPages > 1 && (
        <nav
          aria-label="Páginas de empresas inativas"
          className="d-flex align-items-center justify-content-between gap-2 mt-2"
        >
          <Button
            type="button"
            variant="outline-dark"
            onClick={() => setPagina((p) => p - 1)}
            disabled={pagina === 0 || consulta.isFetching}
          >
            Anterior
          </Button>
          <span aria-live="polite">
            Página {pagina + 1} de {totalPages}
          </span>
          <Button
            type="button"
            variant="outline-dark"
            onClick={() => setPagina((p) => p + 1)}
            disabled={pagina + 1 >= totalPages || consulta.isFetching}
          >
            Próxima
          </Button>
        </nav>
      )}
    </section>
  )
}

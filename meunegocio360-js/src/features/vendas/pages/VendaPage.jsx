import Card from 'react-bootstrap/Card'
import Spinner from 'react-bootstrap/Spinner'
import { Link, useLocation, useParams } from 'react-router'
import { ApiError } from '../../../shared/lib/http.js'
import { useDocumentTitle } from '../../../shared/lib/useDocumentTitle.js'
import AcessoNegado from '../../../shared/ui/AcessoNegado.jsx'
import { ErrorAlert } from '../../../shared/ui/ErrorAlert.jsx'
import { DetalheVenda } from '../components/DetalheVenda.jsx'
import { FormularioVenda } from '../components/FormularioVenda.jsx'
import { SeloStatusVenda } from '../components/SeloStatusVenda.jsx'
import { useFormularioVenda } from '../hooks/useFormularioVenda.js'
import { useVenda } from '../hooks/useVendas.js'
import { STATUS_VENDA } from '../status.js'

function VendaNaoEncontrada() {
  useDocumentTitle('Venda não encontrada')
  return (
    <div className="container py-5 text-center">
      <h1>Venda não encontrada</h1>
      <p className="text-body-secondary">A venda não existe ou foi excluída.</p>
      <Link to="/vendas">Voltar para as vendas</Link>
    </div>
  )
}

/** Rascunho: formulário de edição, montado com a venda já carregada. */
function EdicaoDoRascunho({ venda, recarregar, abrirConfirmacao }) {
  useDocumentTitle('Editar venda')
  const formulario = useFormularioVenda({ venda, recarregar, abrirConfirmacao })
  return (
    <>
      <div className="d-flex flex-wrap align-items-center gap-3 mt-2 mb-3">
        <h1 className="mb-0">Editar venda</h1>
        <SeloStatusVenda status={venda.status} />
      </div>
      <Card className="shadow-sm">
        <Card.Body>
          <FormularioVenda formulario={formulario} salvo />
        </Card.Body>
      </Card>
    </>
  )
}

function DetalheDaVenda(props) {
  useDocumentTitle(`Venda nº ${props.venda.numero}`)
  return <DetalheVenda {...props} />
}

/**
 * Rota /vendas/:id (RF-FE-007, "Telas e rotas"): rascunho abre o formulário de
 * edição; confirmada ou cancelada, o detalhe somente leitura. SALE_NOT_FOUND
 * (ou id malformado, 400) exibe "Venda não encontrada".
 */
export default function VendaPage() {
  const { id } = useParams()
  const location = useLocation()
  const consulta = useVenda(id)
  const erro = consulta.error
  const recarregar = async () => (await consulta.refetch()).data ?? null

  if (erro instanceof ApiError) {
    if (erro.code === 'SALE_NOT_FOUND' || erro.status === 400) {
      return <VendaNaoEncontrada />
    }
    if (erro.status === 403) return <AcessoNegado />
  }

  const venda = consulta.data
  return (
    <div className="container py-4 py-lg-5">
      <Link to="/vendas">Voltar para as vendas</Link>

      {consulta.isPending && (
        <div role="status" className="d-flex align-items-center gap-2 mt-3">
          <Spinner animation="border" size="sm" aria-hidden="true" />
          <span>Carregando a venda…</span>
        </div>
      )}

      {consulta.isError && (
        <ErrorAlert
          className="mt-3"
          acao={{
            rotulo: 'Tentar novamente',
            aoClicar: () => consulta.refetch(),
            desabilitada: consulta.isFetching,
          }}
        >
          não foi possível carregar a venda.
        </ErrorAlert>
      )}

      {venda && venda.status === STATUS_VENDA.RASCUNHO && (
        // A chave remonta o formulário ao trocar de venda.
        <EdicaoDoRascunho
          key={venda.id}
          venda={venda}
          recarregar={recarregar}
          abrirConfirmacao={Boolean(location.state?.abrirConfirmacao)}
        />
      )}

      {venda && venda.status !== STATUS_VENDA.RASCUNHO && (
        <DetalheDaVenda
          venda={venda}
          recarregar={recarregar}
          recarregando={consulta.isFetching}
        />
      )}
    </div>
  )
}

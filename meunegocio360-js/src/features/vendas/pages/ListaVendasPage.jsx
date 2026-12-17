import { useEffect } from 'react'
import Button from 'react-bootstrap/Button'
import Card from 'react-bootstrap/Card'
import Spinner from 'react-bootstrap/Spinner'
import { Link } from 'react-router'
import { useDocumentTitle } from '../../../shared/lib/useDocumentTitle.js'
import { useUrlFilters } from '../../../shared/lib/useUrlFilters.js'
import { ErrorAlert } from '../../../shared/ui/ErrorAlert.jsx'
import { ListToolbar } from '../../../shared/ui/ListToolbar.jsx'
import { Paginacao } from '../../../shared/ui/Paginacao.jsx'
import { FiltrosDeVendas } from '../components/FiltrosDeVendas.jsx'
import { TabelaVendas } from '../components/TabelaVendas.jsx'
import { FILTROS_DE_VENDAS } from '../filtros.js'
import { useBuscaVendas } from '../hooks/useVendas.js'

const TAMANHO_DA_PAGINA = 20
const ERRO_DO_PERIODO = 'A data final não pode ser anterior à inicial.'

function BotaoNovaVenda() {
  return (
    <Link to="/vendas/nova" className="btn btn-primary">
      Nova venda
    </Link>
  )
}

/**
 * Lista de vendas, rota /vendas (RF-FE-007, "Telas e rotas"): busca por número
 * ou cliente, filtros Status, Cliente e Período e página na URL
 * (`?q=&status=&clienteId=&de=&ate=&page=`, RNF-FE-27), paginação no servidor
 * e os estados de carregamento, vazio, erro e sucesso (RNF-062).
 */
export default function ListaVendasPage() {
  useDocumentTitle('Vendas')
  const { filtros, definir, limpar, filtrado } = useUrlFilters({
    extras: FILTROS_DE_VENDAS,
  })
  const { q, status, clienteId, de, ate, page } = filtros
  // Período invertido: avisa no campo e não consulta (a API responderia 400).
  const erroDoPeriodo = de && ate && de > ate ? ERRO_DO_PERIODO : null
  const consulta = useBuscaVendas(
    { q, status, clienteId, de, ate, page, size: TAMANHO_DA_PAGINA },
    { enabled: !erroDoPeriodo },
  )
  const dados = consulta.data

  // Página além da última (ex.: o último rascunho da página foi excluído): volta.
  useEffect(() => {
    if (dados && dados.content.length === 0 && page > 0) {
      definir({ page: Math.max(dados.totalPages - 1, 0) })
    }
  }, [dados, page, definir])

  let conteudo
  if (erroDoPeriodo) {
    conteudo = (
      <p className="text-center py-4 mb-0">
        Ajuste o período para ver as vendas.
      </p>
    )
  } else if (consulta.isPending) {
    conteudo = (
      <div role="status" className="d-flex align-items-center gap-2 py-3">
        <Spinner animation="border" size="sm" aria-hidden="true" />
        <span>Carregando as vendas…</span>
      </div>
    )
  } else if (consulta.isError) {
    conteudo = (
      <ErrorAlert
        acao={{
          rotulo: 'Tentar novamente',
          aoClicar: () => consulta.refetch(),
          desabilitada: consulta.isFetching,
        }}
      >
        não foi possível carregar as vendas.
      </ErrorAlert>
    )
  } else if (dados.totalElements === 0) {
    conteudo = filtrado ? (
      <div className="text-center py-4" role="status">
        <p>Nenhuma venda encontrada para os filtros aplicados.</p>
        <Button type="button" variant="outline-dark" onClick={limpar}>
          Limpar filtros
        </Button>
      </div>
    ) : (
      <div className="text-center py-4" role="status">
        <p>Nenhuma venda registrada. Registre a primeira venda.</p>
        <BotaoNovaVenda />
      </div>
    )
  } else {
    conteudo = (
      <>
        <TabelaVendas vendas={dados.content} total={dados.totalElements} />
        <Paginacao
          rotulo="Páginas de vendas"
          pagina={page}
          totalDePaginas={dados.totalPages}
          aoMudar={(pagina) => definir({ page: pagina })}
          desabilitada={consulta.isFetching}
        />
      </>
    )
  }

  return (
    <div className="container py-4 py-lg-5">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <h1 className="mb-0">Vendas</h1>
        <BotaoNovaVenda />
      </div>

      <ListToolbar
        id="vendas"
        rotuloBusca="Buscar por número ou cliente"
        q={q}
        aoBuscar={(texto) => definir({ q: texto })}
        alinharPeloTopo
      >
        <FiltrosDeVendas
          filtros={filtros}
          definir={definir}
          erroDoPeriodo={erroDoPeriodo}
        />
      </ListToolbar>

      <Card className="shadow-sm">
        <Card.Body aria-busy={consulta.isFetching}>{conteudo}</Card.Body>
      </Card>
    </div>
  )
}

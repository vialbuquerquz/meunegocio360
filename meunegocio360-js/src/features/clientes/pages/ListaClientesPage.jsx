import { useEffect } from 'react'
import Alert from 'react-bootstrap/Alert'
import Button from 'react-bootstrap/Button'
import Card from 'react-bootstrap/Card'
import Spinner from 'react-bootstrap/Spinner'
import { Link } from 'react-router'
import { useDocumentTitle } from '../../../shared/lib/useDocumentTitle.js'
import { useUrlFilters } from '../../../shared/lib/useUrlFilters.js'
import { ErrorAlert } from '../../../shared/ui/ErrorAlert.jsx'
import { ListToolbar } from '../../../shared/ui/ListToolbar.jsx'
import { Paginacao } from '../../../shared/ui/Paginacao.jsx'
import { ModalAcaoCliente } from '../components/ModalAcaoCliente.jsx'
import { TabelaClientes } from '../components/TabelaClientes.jsx'
import { useAcoesCliente } from '../hooks/useAcoesCliente.js'
import { useBuscaClientes } from '../hooks/useBuscaClientes.js'

const TAMANHO_DA_PAGINA = 20

function AvisoDaLista({ aviso, aoFechar }) {
  if (!aviso) return null
  if (aviso.tipo === 'sucesso') {
    return (
      <Alert
        variant="success"
        role="status"
        dismissible
        closeLabel="Fechar mensagem"
        onClose={aoFechar}
        transition={false}
      >
        {aviso.texto}
      </Alert>
    )
  }
  if (aviso.tipo === 'empresa') {
    return (
      <ErrorAlert>
        Cadastre ou ative a empresa para continuar.{' '}
        <Link to="/empresa">Ir para Empresa</Link>
      </ErrorAlert>
    )
  }
  return <ErrorAlert>{aviso.texto}</ErrorAlert>
}

function BotaoNovoCliente() {
  return (
    <Link to="/clientes/novo" className="btn btn-primary">
      Novo cliente
    </Link>
  )
}

/**
 * Lista de clientes, rota /clientes (RF-FE-003, "Telas e rotas"): busca com
 * debounce, filtro de situação e página na URL (RNF-FE-27), paginação no
 * servidor (RNF-054) e os estados obrigatórios (RNF-062).
 */
export default function ListaClientesPage() {
  useDocumentTitle('Clientes')
  const { filtros, definir, limpar, filtrado } = useUrlFilters()
  const consulta = useBuscaClientes(
    { ...filtros, size: TAMANHO_DA_PAGINA },
    { manterAnterior: true },
  )
  const acoes = useAcoesCliente()
  const dados = consulta.data

  // Página além da última (ex.: o último cliente da página foi excluído): volta.
  useEffect(() => {
    if (dados && dados.content.length === 0 && filtros.page > 0) {
      definir({ page: Math.max(dados.totalPages - 1, 0) })
    }
  }, [dados, filtros.page, definir])

  let conteudo
  if (consulta.isPending) {
    conteudo = (
      <div role="status" className="d-flex align-items-center gap-2 py-3">
        <Spinner animation="border" size="sm" aria-hidden="true" />
        <span>Carregando clientes…</span>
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
        não foi possível carregar os clientes.
      </ErrorAlert>
    )
  } else if (dados.totalElements === 0) {
    conteudo = filtrado ? (
      <div className="text-center py-4" role="status">
        <p>Nenhum cliente encontrado para a busca.</p>
        <Button type="button" variant="outline-dark" onClick={limpar}>
          Limpar filtros
        </Button>
      </div>
    ) : (
      <div className="text-center py-4" role="status">
        <p>Nenhum cliente cadastrado. Cadastre o primeiro cliente.</p>
        <BotaoNovoCliente />
      </div>
    )
  } else {
    conteudo = (
      <>
        <TabelaClientes
          clientes={dados.content}
          totalDeClientes={dados.totalElements}
          ocupado={acoes.ocupado}
          reativandoId={acoes.reativandoId}
          aoInativar={acoes.pedirInativacao}
          aoReativar={acoes.reativar}
          aoExcluir={acoes.pedirExclusao}
        />
        <Paginacao
          rotulo="Páginas de clientes"
          pagina={filtros.page}
          totalDePaginas={dados.totalPages}
          aoMudar={(page) => definir({ page })}
          desabilitada={consulta.isFetching}
        />
      </>
    )
  }

  return (
    <main className="container py-4 py-lg-5">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <h1 className="mb-0">Clientes</h1>
        <BotaoNovoCliente />
      </div>

      <ListToolbar
        id="clientes"
        rotuloBusca="Buscar por nome ou documento"
        q={filtros.q}
        situacao={filtros.situacao}
        aoBuscar={(q) => definir({ q })}
        aoMudarSituacao={(situacao) => definir({ situacao })}
      />

      <AvisoDaLista aviso={acoes.aviso} aoFechar={acoes.fecharAviso} />

      <Card className="shadow-sm">
        <Card.Body aria-busy={consulta.isFetching}>{conteudo}</Card.Body>
      </Card>

      <ModalAcaoCliente
        modal={acoes.modal}
        ocupado={acoes.ocupado}
        aoConfirmar={acoes.confirmar}
        aoCancelar={acoes.cancelar}
      />
    </main>
  )
}

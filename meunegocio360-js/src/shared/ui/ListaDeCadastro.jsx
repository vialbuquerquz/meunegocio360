import { useEffect } from 'react'
import Alert from 'react-bootstrap/Alert'
import Button from 'react-bootstrap/Button'
import Card from 'react-bootstrap/Card'
import Spinner from 'react-bootstrap/Spinner'
import { Link } from 'react-router'
import { useAcoesDeCadastro } from '../lib/useAcoesDeCadastro.js'
import { useDocumentTitle } from '../lib/useDocumentTitle.js'
import { useUrlFilters } from '../lib/useUrlFilters.js'
import { ErrorAlert } from './ErrorAlert.jsx'
import { ListToolbar } from './ListToolbar.jsx'
import { ModalAcaoDeCadastro } from './ModalAcaoDeCadastro.jsx'
import { Paginacao } from './Paginacao.jsx'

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

function BotaoNovo({ textos }) {
  return (
    <Link to={`${textos.rota}/novo`} className="btn btn-primary">
      {textos.botaoNovo}
    </Link>
  )
}

/**
 * Tela de lista de um cadastro, ex.: /clientes, /fornecedores, /catalogo e
 * /catalogo/categorias (RF-FE-003, RF-FE-004 e RF-FE-005, "Telas e rotas"):
 * busca com debounce, filtros e página na URL (RNF-FE-27), paginação no
 * servidor (RNF-054), os estados obrigatórios (RNF-062) e as ações de
 * inativar, reativar e excluir. Cada cadastro informa a sua tabela e, se
 * houver, os filtros extras.
 *
 * @param {object} props
 * @param {{textos: object, hooks: object}} props.cadastro
 * @param {import('react').ComponentType<object>} props.Tabela  recebe textos,
 *   registros, total, ocupado, reativandoId, aoInativar, aoReativar, aoExcluir
 *   e `propsDaTabela`
 * @param {string} props.rotuloBusca  ex.: "Buscar por nome ou documento"
 * @param {Record<string, {valido?: Function}>} [props.filtrosExtras]  ver useUrlFilters
 * @param {(api: {filtros: object, definir: Function}) => import('react').ReactNode} [props.renderizarFiltros]
 * @param {import('react').ReactNode} [props.acoesDoCabecalho]  ex.: atalho "Categorias"
 * @param {import('react').ReactNode} [props.botaoNovo]  substitui o link "Novo ..."
 * @param {object} [props.propsDaTabela]  repassadas à Tabela (ex.: aoRenomear)
 */
export function ListaDeCadastro({
  cadastro,
  Tabela,
  rotuloBusca,
  filtrosExtras,
  renderizarFiltros,
  acoesDoCabecalho,
  botaoNovo,
  propsDaTabela,
}) {
  const { textos, hooks } = cadastro
  useDocumentTitle(textos.tituloLista)
  const { filtros, definir, limpar, filtrado } = useUrlFilters({
    extras: filtrosExtras,
  })
  const consulta = hooks.useBusca(
    { ...filtros, size: TAMANHO_DA_PAGINA },
    { manterAnterior: true },
  )
  const acoes = useAcoesDeCadastro(cadastro)
  const novo = botaoNovo ?? <BotaoNovo textos={textos} />
  const dados = consulta.data

  // Página além da última (ex.: o último registro da página foi excluído): volta.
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
        <span>{textos.carregandoLista}</span>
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
        {textos.falhaLista}
      </ErrorAlert>
    )
  } else if (dados.totalElements === 0) {
    conteudo = filtrado ? (
      <div className="text-center py-4" role="status">
        <p>{textos.buscaSemResultado}</p>
        <Button type="button" variant="outline-dark" onClick={limpar}>
          Limpar filtros
        </Button>
      </div>
    ) : (
      <div className="text-center py-4" role="status">
        <p>{textos.listaVazia}</p>
        {novo}
      </div>
    )
  } else {
    conteudo = (
      <>
        <Tabela
          {...propsDaTabela}
          textos={textos}
          registros={dados.content}
          total={dados.totalElements}
          ocupado={acoes.ocupado}
          reativandoId={acoes.reativandoId}
          aoInativar={acoes.pedirInativacao}
          aoReativar={acoes.reativar}
          aoExcluir={acoes.pedirExclusao}
        />
        <Paginacao
          rotulo={textos.rotuloPaginacao}
          pagina={filtros.page}
          totalDePaginas={dados.totalPages}
          aoMudar={(page) => definir({ page })}
          desabilitada={consulta.isFetching}
        />
      </>
    )
  }

  return (
    <div className="container py-4 py-lg-5">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <h1 className="mb-0">{textos.tituloLista}</h1>
        <div className="d-flex flex-wrap gap-2">
          {acoesDoCabecalho}
          {novo}
        </div>
      </div>

      <ListToolbar
        id={textos.plural}
        rotuloBusca={rotuloBusca}
        q={filtros.q}
        situacao={filtros.situacao}
        aoBuscar={(q) => definir({ q })}
        aoMudarSituacao={(situacao) => definir({ situacao })}
      >
        {renderizarFiltros?.({ filtros, definir })}
      </ListToolbar>

      <AvisoDaLista aviso={acoes.aviso} aoFechar={acoes.fecharAviso} />

      <Card className="shadow-sm">
        <Card.Body aria-busy={consulta.isFetching}>{conteudo}</Card.Body>
      </Card>

      <ModalAcaoDeCadastro
        textos={textos}
        modal={acoes.modal}
        ocupado={acoes.ocupado}
        aoConfirmar={acoes.confirmar}
        aoCancelar={acoes.cancelar}
      />
    </div>
  )
}

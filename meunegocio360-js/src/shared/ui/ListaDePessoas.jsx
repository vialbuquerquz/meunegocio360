import { useEffect } from 'react'
import Alert from 'react-bootstrap/Alert'
import Button from 'react-bootstrap/Button'
import Card from 'react-bootstrap/Card'
import Spinner from 'react-bootstrap/Spinner'
import { Link } from 'react-router'
import { useAcoesPessoa } from '../lib/useAcoesPessoa.js'
import { useDocumentTitle } from '../lib/useDocumentTitle.js'
import { useUrlFilters } from '../lib/useUrlFilters.js'
import { ErrorAlert } from './ErrorAlert.jsx'
import { ListToolbar } from './ListToolbar.jsx'
import { ModalAcaoPessoa } from './ModalAcaoPessoa.jsx'
import { Paginacao } from './Paginacao.jsx'
import { TabelaPessoas } from './TabelaPessoas.jsx'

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
 * Tela de lista de um cadastro de pessoas, ex.: /clientes e /fornecedores
 * (RF-FE-003 e RF-FE-004, "Telas e rotas"): busca com debounce, filtro de
 * situação e página na URL (RNF-FE-27), paginação no servidor (RNF-054) e os
 * estados obrigatórios (RNF-062).
 *
 * @param {{cadastro: {textos: object, hooks: object}}} props
 */
export function ListaDePessoas({ cadastro }) {
  const { textos, hooks } = cadastro
  useDocumentTitle(textos.tituloLista)
  const { filtros, definir, limpar, filtrado } = useUrlFilters()
  const consulta = hooks.useBusca(
    { ...filtros, size: TAMANHO_DA_PAGINA },
    { manterAnterior: true },
  )
  const acoes = useAcoesPessoa(cadastro)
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
        <BotaoNovo textos={textos} />
      </div>
    )
  } else {
    conteudo = (
      <>
        <TabelaPessoas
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
        <BotaoNovo textos={textos} />
      </div>

      <ListToolbar
        id={textos.plural}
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

      <ModalAcaoPessoa
        textos={textos}
        modal={acoes.modal}
        ocupado={acoes.ocupado}
        aoConfirmar={acoes.confirmar}
        aoCancelar={acoes.cancelar}
      />
    </div>
  )
}

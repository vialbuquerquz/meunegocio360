import { Link } from 'react-router'
import { ListaDeCadastro } from '../../../shared/ui/ListaDeCadastro.jsx'
import { CADASTRO_ITENS } from '../cadastro.js'
import { FiltrosDoCatalogo } from '../components/FiltrosDoCatalogo.jsx'
import { FILTROS_DO_CATALOGO } from '../filtros.js'
import { TabelaItens } from '../components/TabelaItens.jsx'

const renderizarFiltros = (api) => <FiltrosDoCatalogo {...api} />

/**
 * Lista do catálogo, rota /catalogo (RF-FE-005, "Telas e rotas"): busca por
 * nome ou código, filtros Tipo, Categoria e Situação e página na URL
 * (`?q=&tipo=&categoriaId=&situacao=&page=`), com atalho para as categorias.
 */
export default function ListaCatalogoPage() {
  return (
    <ListaDeCadastro
      cadastro={CADASTRO_ITENS}
      Tabela={TabelaItens}
      rotuloBusca="Buscar por nome ou código"
      filtrosExtras={FILTROS_DO_CATALOGO}
      renderizarFiltros={renderizarFiltros}
      acoesDoCabecalho={
        <Link to="/catalogo/categorias" className="btn btn-outline-dark">
          Categorias
        </Link>
      }
    />
  )
}

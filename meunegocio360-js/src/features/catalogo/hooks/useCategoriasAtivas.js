import { SITUACAO } from '../../../shared/lib/useUrlFilters.js'
import { CADASTRO_CATEGORIAS } from '../cadastro.js'

// Máximo por página da API (RF-BE-005): o filtro e o formulário oferecem até
// 100 categorias ativas, em ordem de nome.
const MAXIMO_DE_CATEGORIAS = 100

/**
 * Categorias ativas para o filtro da lista e o campo do formulário (RF-FE-005).
 * Usa a mesma consulta das categorias, então criar, renomear, inativar ou
 * excluir uma categoria a atualiza (invalidação de ["categorias"]).
 */
export function useCategoriasAtivas() {
  return CADASTRO_CATEGORIAS.hooks.useBusca(
    { q: '', situacao: SITUACAO.ATIVO, page: 0, size: MAXIMO_DE_CATEGORIAS },
    { select: (pagina) => pagina.content },
  )
}

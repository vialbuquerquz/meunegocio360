// Chamadas HTTP dos itens do catálogo (RNF-FE-03), conforme o contrato do
// RF-BE-005. A listagem aceita os filtros `tipo` e `categoriaId`.
import { criarApiDeCadastro } from '../../../shared/lib/apiDeCadastro.js'

export const itensApi = criarApiDeCadastro('/itens-catalogo')

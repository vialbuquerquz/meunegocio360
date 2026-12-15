// Chamadas HTTP das categorias do catálogo (RNF-FE-03), conforme o contrato do
// RF-BE-005. Não há consulta por id: renomear usa PUT com a `versao` da lista.
import { criarApiDeCadastro } from '../../../shared/lib/apiDeCadastro.js'

export const categoriasApi = criarApiDeCadastro('/categorias')

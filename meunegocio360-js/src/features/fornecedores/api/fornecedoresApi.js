// Chamadas HTTP de fornecedores (RNF-FE-03), conforme o contrato do RF-BE-004.
import { criarApiDeCadastro } from '../../../shared/lib/apiDeCadastro.js'

export const fornecedoresApi = criarApiDeCadastro('/fornecedores')

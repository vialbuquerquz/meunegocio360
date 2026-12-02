// Chamadas HTTP de clientes (RNF-FE-03), conforme o contrato do RF-BE-003.
import { criarApiDeCadastro } from '../../../shared/lib/apiDeCadastro.js'

export const clientesApi = criarApiDeCadastro('/clientes')

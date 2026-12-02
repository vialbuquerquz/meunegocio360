import { ListaDePessoas } from '../../../shared/ui/ListaDePessoas.jsx'
import { CADASTRO_FORNECEDORES } from '../cadastro.js'

/** Lista de fornecedores, rota /fornecedores (RF-FE-004, "Telas e rotas"). */
export default function ListaFornecedoresPage() {
  return <ListaDePessoas cadastro={CADASTRO_FORNECEDORES} />
}

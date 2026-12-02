import { ListaDePessoas } from '../../../shared/ui/ListaDePessoas.jsx'
import { CADASTRO_CLIENTES } from '../cadastro.js'

/** Lista de clientes, rota /clientes (RF-FE-003, "Telas e rotas"). */
export default function ListaClientesPage() {
  return <ListaDePessoas cadastro={CADASTRO_CLIENTES} />
}

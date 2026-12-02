import { EdicaoDePessoa } from '../../../shared/ui/EdicaoDePessoa.jsx'
import { CADASTRO_CLIENTES } from '../cadastro.js'

/** Edição de cliente, rota /clientes/:id (RF-FE-003, "Telas e rotas"). */
export default function EditarClientePage() {
  return <EdicaoDePessoa cadastro={CADASTRO_CLIENTES} />
}

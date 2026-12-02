import { CadastroDePessoa } from '../../../shared/ui/CadastroDePessoa.jsx'
import { CADASTRO_CLIENTES } from '../cadastro.js'

/** Cadastro de cliente, rota /clientes/novo (RF-FE-003, "Telas e rotas"). */
export default function NovoClientePage() {
  return <CadastroDePessoa cadastro={CADASTRO_CLIENTES} />
}

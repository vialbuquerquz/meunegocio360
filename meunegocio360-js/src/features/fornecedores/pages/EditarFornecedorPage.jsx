import { EdicaoDePessoa } from '../../../shared/ui/EdicaoDePessoa.jsx'
import { CADASTRO_FORNECEDORES } from '../cadastro.js'

/** Edição de fornecedor, rota /fornecedores/:id (RF-FE-004, "Telas e rotas"). */
export default function EditarFornecedorPage() {
  return <EdicaoDePessoa cadastro={CADASTRO_FORNECEDORES} />
}

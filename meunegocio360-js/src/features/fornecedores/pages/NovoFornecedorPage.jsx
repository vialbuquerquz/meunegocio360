import { CadastroDePessoa } from '../../../shared/ui/CadastroDePessoa.jsx'
import { CADASTRO_FORNECEDORES } from '../cadastro.js'

/** Cadastro de fornecedor, rota /fornecedores/novo (RF-FE-004, "Telas e rotas"). */
export default function NovoFornecedorPage() {
  return <CadastroDePessoa cadastro={CADASTRO_FORNECEDORES} />
}

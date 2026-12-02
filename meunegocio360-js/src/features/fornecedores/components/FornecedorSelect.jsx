import { SeletorDePessoa } from '../../../shared/ui/SeletorDePessoa.jsx'
import { CADASTRO_FORNECEDORES } from '../cadastro.js'

/**
 * Seletor de fornecedor para qualquer tela que referencie um fornecedor
 * (RF-FE-004, "Seletor FornecedorSelect"): somente fornecedores ATIVOS, pela
 * mesma busca da lista (GET /fornecedores?q=&situacao=ATIVO&size=10).
 * Comportamento e acessibilidade vêm do Combobox compartilhado, o mesmo do
 * ClienteSelect.
 *
 * @param {object} props  value, onChange, label, invalid, disabled, mensagemDeErro
 */
export function FornecedorSelect(props) {
  return <SeletorDePessoa cadastro={CADASTRO_FORNECEDORES} {...props} />
}

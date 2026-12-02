import { SeletorDePessoa } from '../../../shared/ui/SeletorDePessoa.jsx'
import { CADASTRO_CLIENTES } from '../cadastro.js'

/**
 * Seletor de cliente para qualquer tela que referencie um cliente (RF-FE-003,
 * "Seletor ClienteSelect"): somente clientes ATIVOS, pela mesma busca da lista.
 * Comportamento e acessibilidade vêm do Combobox compartilhado.
 *
 * @param {object} props  value, onChange, label, invalid, disabled, mensagemDeErro
 */
export function ClienteSelect(props) {
  return <SeletorDePessoa cadastro={CADASTRO_CLIENTES} {...props} />
}

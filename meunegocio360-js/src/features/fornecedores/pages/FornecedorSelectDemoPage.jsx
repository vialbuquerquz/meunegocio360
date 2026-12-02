import { SeletorDePessoaDemo } from '../../../shared/ui/SeletorDePessoaDemo.jsx'
import { CADASTRO_FORNECEDORES } from '../cadastro.js'
import { FornecedorSelect } from '../components/FornecedorSelect.jsx'

/**
 * Rota de apoio /dev/fornecedor-select (RF-FE-004, "Seletor FornecedorSelect"),
 * registrada SOMENTE em desenvolvimento (import.meta.env.DEV).
 */
export default function FornecedorSelectDemoPage() {
  return (
    <SeletorDePessoaDemo
      nome="FornecedorSelect"
      Seletor={FornecedorSelect}
      textoNenhum={CADASTRO_FORNECEDORES.textos.nenhumSelecionado}
    />
  )
}

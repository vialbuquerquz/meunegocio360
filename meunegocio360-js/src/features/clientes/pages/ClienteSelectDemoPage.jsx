import { SeletorDePessoaDemo } from '../../../shared/ui/SeletorDePessoaDemo.jsx'
import { CADASTRO_CLIENTES } from '../cadastro.js'
import { ClienteSelect } from '../components/ClienteSelect.jsx'

/**
 * Rota de apoio /dev/cliente-select (RF-FE-003, "Seletor ClienteSelect"),
 * registrada SOMENTE em desenvolvimento (import.meta.env.DEV).
 */
export default function ClienteSelectDemoPage() {
  return (
    <SeletorDePessoaDemo
      nome="ClienteSelect"
      Seletor={ClienteSelect}
      textoNenhum={CADASTRO_CLIENTES.textos.nenhumSelecionado}
    />
  )
}

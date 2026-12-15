import { CadastroDeRegistro } from '../../../shared/ui/CadastroDeRegistro.jsx'
import { CADASTRO_ITENS } from '../cadastro.js'
import { FormularioItem } from '../components/FormularioItem.jsx'
import { useFormularioItem } from '../hooks/useFormularioItem.js'

/** Cadastro de produto ou serviço, rota /catalogo/novo (RF-FE-005, "Telas e rotas"). */
export default function NovoItemPage() {
  return (
    <CadastroDeRegistro
      cadastro={CADASTRO_ITENS}
      useFormulario={useFormularioItem}
      Formulario={FormularioItem}
    />
  )
}

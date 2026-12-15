import { EdicaoDeRegistro } from '../../../shared/ui/EdicaoDeRegistro.jsx'
import { CADASTRO_ITENS } from '../cadastro.js'
import { FormularioItem } from '../components/FormularioItem.jsx'
import { useFormularioItem } from '../hooks/useFormularioItem.js'

/**
 * Edição de item, rota /catalogo/:id (RF-FE-005, "Telas e rotas"):
 * ITEM_NOT_FOUND exibe "Item não encontrado"; o tipo fica desabilitado.
 */
export default function EditarItemPage() {
  return (
    <EdicaoDeRegistro
      cadastro={CADASTRO_ITENS}
      useFormulario={useFormularioItem}
      Formulario={FormularioItem}
    />
  )
}

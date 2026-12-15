import { useFormularioPessoa } from '../lib/useFormularioPessoa.js'
import { EdicaoDeRegistro } from './EdicaoDeRegistro.jsx'
import { FormularioPessoa } from './FormularioPessoa.jsx'

/**
 * Edição de pessoa, ex.: /clientes/:id e /fornecedores/:id (RF-FE-003 e
 * RF-FE-004, "Telas e rotas"), sobre a tela genérica de edição.
 *
 * @param {{cadastro: {textos: object, hooks: object}}} props
 */
export function EdicaoDePessoa({ cadastro }) {
  return (
    <EdicaoDeRegistro
      cadastro={cadastro}
      useFormulario={useFormularioPessoa}
      Formulario={FormularioPessoa}
    />
  )
}

import { useFormularioPessoa } from '../lib/useFormularioPessoa.js'
import { CadastroDeRegistro } from './CadastroDeRegistro.jsx'
import { FormularioPessoa } from './FormularioPessoa.jsx'

/**
 * Cadastro de pessoa, ex.: /clientes/novo e /fornecedores/novo (RF-FE-003 e
 * RF-FE-004, "Telas e rotas"), sobre a tela genérica de cadastro.
 *
 * @param {{cadastro: {textos: object, hooks: object}}} props
 */
export function CadastroDePessoa({ cadastro }) {
  return (
    <CadastroDeRegistro
      cadastro={cadastro}
      useFormulario={useFormularioPessoa}
      Formulario={FormularioPessoa}
    />
  )
}

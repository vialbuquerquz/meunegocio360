import Form from 'react-bootstrap/Form'
import { formatarDocumento, TIPO_PESSOA } from '../lib/documentos.js'

/**
 * Campo de CPF ou CNPJ com máscara conforme o tipo de pessoa (RNF-FE-28). Ao
 * colar um valor com letras, só os dígitos são mantidos. O valor do campo é o
 * texto mascarado; quem envia à API remove a máscara.
 *
 * @param {object} props
 * @param {'FISICA'|'JURIDICA'} props.tipo
 * @param {string} props.value
 * @param {(valor: string) => void} props.onChange  recebe o valor já mascarado
 */
export function DocumentoInput({ tipo, value, onChange, ...props }) {
  const juridica = tipo === TIPO_PESSOA.JURIDICA
  return (
    <Form.Control
      type="text"
      inputMode="numeric"
      autoComplete="off"
      placeholder={juridica ? '00.000.000/0000-00' : '000.000.000-00'}
      {...props}
      value={value}
      onChange={(evento) =>
        onChange(formatarDocumento(evento.target.value, tipo))
      }
    />
  )
}

import Form from 'react-bootstrap/Form'
import { mascararMoeda, normalizarMoeda } from '../lib/moeda.js'

/**
 * Campo de valor monetário em pt-BR (RNF-FE-28; criado no RF-FE-005 e
 * compartilhado com vendas, RF-FE-007): aplica a máscara ao digitar e completa
 * as 2 casas ao sair. Recebe as props do `field` do Controller (value,
 * onChange, onBlur, name, ref) e as de acessibilidade do `Campo`.
 */
export function CampoMoeda({ value, onChange, onBlur, ...props }) {
  return (
    <Form.Control
      type="text"
      inputMode="decimal"
      autoComplete="off"
      placeholder="0,00"
      {...props}
      value={value}
      onChange={(evento) => onChange(mascararMoeda(evento.target.value))}
      onBlur={() => {
        onChange(normalizarMoeda(value))
        onBlur?.()
      }}
    />
  )
}

import Badge from 'react-bootstrap/Badge'
import { ROTULO_DO_STATUS, STATUS_VENDA } from '../status.js'

const ESTILO = {
  [STATUS_VENDA.RASCUNHO]: {
    bg: 'light',
    text: 'dark',
    className: 'border border-dark',
  },
  [STATUS_VENDA.CONFIRMADA]: { bg: 'success' },
  [STATUS_VENDA.CANCELADA]: { bg: 'secondary' },
}

/** Selo do status com texto ("Rascunho", "Confirmada", "Cancelada"; RNF-060). */
export function SeloStatusVenda({ status }) {
  return <Badge {...ESTILO[status]}>{ROTULO_DO_STATUS[status]}</Badge>
}

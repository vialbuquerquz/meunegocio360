import Badge from 'react-bootstrap/Badge'
import { ROTULO_DO_TIPO, TIPO_ITEM } from '../tipos.js'

/**
 * Selo de tipo do item com texto "Produto" ou "Serviço": a informação nunca
 * depende só da cor (RF-FE-005, "Telas e rotas"; RNF-060).
 */
export function SeloTipo({ tipo }) {
  return tipo === TIPO_ITEM.PRODUTO ? (
    <Badge bg="dark">{ROTULO_DO_TIPO[tipo]}</Badge>
  ) : (
    <Badge bg="light" text="dark" className="border border-dark">
      {ROTULO_DO_TIPO[tipo]}
    </Badge>
  )
}

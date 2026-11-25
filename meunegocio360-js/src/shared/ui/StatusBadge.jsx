import Badge from 'react-bootstrap/Badge'

/** Selo de situação com texto (a informação nunca depende só da cor, RNF-060). */
export function StatusBadge({ ativo }) {
  return ativo ? (
    <Badge bg="success">Ativo</Badge>
  ) : (
    <Badge bg="secondary">Inativo</Badge>
  )
}

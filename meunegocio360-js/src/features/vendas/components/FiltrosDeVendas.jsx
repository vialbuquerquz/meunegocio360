import Button from 'react-bootstrap/Button'
import Form from 'react-bootstrap/Form'
import { ClienteSelect, useClienteResumo } from '../../clientes/index.js'
import { ROTULO_DO_STATUS, STATUS_VENDA } from '../status.js'

/**
 * Filtros Status, Cliente e Período da lista de vendas (RF-FE-007, "Telas e
 * rotas"). Os valores vêm da URL; o cliente é guardado só pelo id e o nome é
 * consultado para o campo continuar preenchido depois de recarregar a página.
 *
 * @param {object} props
 * @param {object} props.filtros  status, clienteId, de, ate
 * @param {(mudancas: object) => void} props.definir
 * @param {string|null} props.erroDoPeriodo
 */
export function FiltrosDeVendas({ filtros, definir, erroDoPeriodo }) {
  const cliente = useClienteResumo(filtros.clienteId)
  const valorDoCliente = filtros.clienteId
    ? (cliente.data ?? { id: filtros.clienteId, nome: '', documento: '' })
    : null

  return (
    <>
      <Form.Group className="col-sm-6 col-lg-2" controlId="vendas-status">
        <Form.Label>Status</Form.Label>
        <Form.Select
          value={filtros.status}
          onChange={(evento) => definir({ status: evento.target.value })}
        >
          <option value="">Todas</option>
          {Object.values(STATUS_VENDA).map((status) => (
            <option key={status} value={status}>
              {ROTULO_DO_STATUS[status]}
            </option>
          ))}
        </Form.Select>
      </Form.Group>
      <div className="col-sm-6 col-lg-3">
        <ClienteSelect
          value={valorDoCliente}
          onChange={(valor) => {
            // Apagar o texto não muda o filtro; só escolher outro ou Limpar.
            if (valor) definir({ clienteId: valor.id })
          }}
        />
        {filtros.clienteId && (
          <Button
            type="button"
            variant="link"
            className="px-0 pt-0 mt-n3"
            onClick={() => definir({ clienteId: '' })}
          >
            Limpar cliente
          </Button>
        )}
      </div>
      <Form.Group className="col-6 col-lg-2" controlId="vendas-de">
        <Form.Label>De</Form.Label>
        <Form.Control
          type="date"
          value={filtros.de}
          onChange={(evento) => definir({ de: evento.target.value })}
        />
      </Form.Group>
      <Form.Group className="col-6 col-lg-2" controlId="vendas-ate">
        <Form.Label>Até</Form.Label>
        <Form.Control
          type="date"
          value={filtros.ate}
          onChange={(evento) => definir({ ate: evento.target.value })}
          isInvalid={Boolean(erroDoPeriodo)}
          aria-invalid={Boolean(erroDoPeriodo)}
          aria-describedby={erroDoPeriodo ? 'vendas-ate-erro' : undefined}
        />
        {erroDoPeriodo && (
          <Form.Control.Feedback
            type="invalid"
            id="vendas-ate-erro"
            role="alert"
          >
            {erroDoPeriodo}
          </Form.Control.Feedback>
        )}
      </Form.Group>
    </>
  )
}

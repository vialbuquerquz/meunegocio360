import Button from 'react-bootstrap/Button'
import Modal from 'react-bootstrap/Modal'
import Spinner from 'react-bootstrap/Spinner'

/**
 * Modal de confirmação (react-bootstrap, RNF-FE-09). Operável só pelo teclado:
 * o foco fica preso no modal, Esc cancela e, ao fechar, o foco volta ao botão
 * que o abriu (restoreFocus, RF-FE-002 "Acessibilidade e teclado").
 */
export function ConfirmModal({
  show,
  titulo,
  children,
  rotuloConfirmar = 'Confirmar',
  rotuloCancelar = 'Cancelar',
  variantConfirmar = 'primary',
  confirmando = false,
  aoConfirmar,
  aoCancelar,
}) {
  return (
    <Modal
      show={show}
      onHide={confirmando ? undefined : aoCancelar}
      backdrop={confirmando ? 'static' : true}
      keyboard={!confirmando}
      restoreFocus
      centered
      aria-labelledby="confirm-modal-titulo"
    >
      <Modal.Header closeButton={!confirmando} closeLabel="Fechar">
        <Modal.Title id="confirm-modal-titulo" as="h2" className="h4">
          {titulo}
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>{children}</Modal.Body>
      <Modal.Footer>
        <Button
          type="button"
          variant="outline-dark"
          onClick={aoCancelar}
          disabled={confirmando}
        >
          {rotuloCancelar}
        </Button>
        <Button
          type="button"
          variant={variantConfirmar}
          onClick={aoConfirmar}
          disabled={confirmando}
        >
          {confirmando && (
            <Spinner
              as="span"
              animation="border"
              size="sm"
              aria-hidden="true"
              className="me-2"
            />
          )}
          {rotuloConfirmar}
        </Button>
      </Modal.Footer>
    </Modal>
  )
}

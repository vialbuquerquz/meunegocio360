import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, useWatch } from 'react-hook-form'
import Button from 'react-bootstrap/Button'
import Form from 'react-bootstrap/Form'
import Modal from 'react-bootstrap/Modal'
import Spinner from 'react-bootstrap/Spinner'
import { ErrorAlert } from '../../../shared/ui/ErrorAlert.jsx'
import { Campo } from '../../../shared/ui/PartesDoFormulario.jsx'
import { esquemaCancelamento, MOTIVO_MAXIMO } from '../schemas.js'

const MENSAGENS_DE_ERRO = {
  contaPaga:
    'Esta venda possui contas a receber já pagas e não pode ser cancelada. O financeiro precisa estornar os pagamentos antes.',
  indisponivel:
    'Não foi possível cancelar a venda agora. Verifique sua conexão e tente novamente.',
}

function ConteudoDoCancelamento({ erro, cancelando, aoConfirmar, aoFechar }) {
  const form = useForm({
    resolver: zodResolver(esquemaCancelamento),
    defaultValues: { motivo: '' },
    shouldFocusError: true,
  })
  const {
    register,
    control,
    formState: { errors },
  } = form
  const motivo = useWatch({ control, name: 'motivo' }) ?? ''

  return (
    <Form
      noValidate
      onSubmit={form.handleSubmit(({ motivo: texto }) => aoConfirmar(texto))}
    >
      <Modal.Header closeButton={!cancelando} closeLabel="Fechar">
        <Modal.Title id="cancelamento-titulo" as="h2" className="h4">
          Cancelar venda
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {erro && <ErrorAlert>{MENSAGENS_DE_ERRO[erro.tipo]}</ErrorAlert>}
        <p>
          As contas a receber em aberto desta venda também serão canceladas.
          Esta ação não pode ser desfeita.
        </p>
        <Campo
          id="cancelamento-motivo"
          rotulo="Motivo"
          erro={errors.motivo}
          ajuda={`${motivo.length} de ${MOTIVO_MAXIMO} caracteres (mínimo 5)`}
          anunciarAjuda={false}
        >
          {(aria) => (
            <Form.Control
              as="textarea"
              rows={3}
              maxLength={MOTIVO_MAXIMO}
              {...aria}
              {...register('motivo')}
            />
          )}
        </Campo>
      </Modal.Body>
      <Modal.Footer>
        <Button
          type="button"
          variant="outline-dark"
          onClick={aoFechar}
          disabled={cancelando}
        >
          Voltar
        </Button>
        <Button type="submit" variant="danger" disabled={cancelando}>
          {cancelando && (
            <Spinner
              as="span"
              animation="border"
              size="sm"
              aria-hidden="true"
              className="me-2"
            />
          )}
          Cancelar venda
        </Button>
      </Modal.Footer>
    </Form>
  )
}

/**
 * Modal de cancelamento (RF-FE-007, "Detalhe da venda"): explica a
 * consequência e exige motivo de 5 a 300 caracteres. Com conta paga
 * (SALE_HAS_PAID_RECEIVABLES), continua aberto com a mensagem de negócio. Ao
 * fechar, o foco volta ao botão que o abriu (restoreFocus).
 */
export function ModalCancelamento({
  aberto,
  erro,
  cancelando,
  aoConfirmar,
  aoFechar,
}) {
  return (
    <Modal
      show={aberto}
      onHide={cancelando ? undefined : aoFechar}
      backdrop={cancelando ? 'static' : true}
      keyboard={!cancelando}
      restoreFocus
      centered
      aria-labelledby="cancelamento-titulo"
    >
      <ConteudoDoCancelamento
        erro={erro}
        cancelando={cancelando}
        aoConfirmar={aoConfirmar}
        aoFechar={aoFechar}
      />
    </Modal>
  )
}

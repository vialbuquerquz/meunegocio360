import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import Button from 'react-bootstrap/Button'
import Form from 'react-bootstrap/Form'
import Modal from 'react-bootstrap/Modal'
import Spinner from 'react-bootstrap/Spinner'
import { dataIsoValida, formatarData } from '../../../shared/lib/datas.js'
import { ErrorAlert } from '../../../shared/ui/ErrorAlert.jsx'
import { Campo } from '../../../shared/ui/PartesDoFormulario.jsx'
import {
  esquemaConfirmacao,
  MENSAGENS_VENDA,
  PARCELAS_MAXIMAS,
} from '../schemas.js'

const OPCOES_DE_PARCELAS = Array.from({ length: PARCELAS_MAXIMAS }, (_, i) =>
  String(i + 1),
)

function ConteudoDaConfirmacao({
  venda,
  erro,
  confirmando,
  aoConfirmar,
  aoFechar,
}) {
  const esquema = useMemo(
    () => esquemaConfirmacao(venda.dataVenda),
    [venda.dataVenda],
  )
  const form = useForm({
    resolver: zodResolver(esquema),
    defaultValues: { parcelas: '1', primeiroVencimento: venda.dataVenda },
    shouldFocusError: true,
  })
  const {
    register,
    control,
    formState: { errors },
  } = form
  const [parcelas, vencimento] = useWatch({
    control,
    name: ['parcelas', 'primeiroVencimento'],
  })
  // Erro do servidor no vencimento (400) aparece no próprio campo.
  const erroDoVencimento =
    errors.primeiroVencimento ??
    (erro?.tipo === 'vencimento'
      ? { message: MENSAGENS_VENDA.vencimentoAnterior }
      : undefined)

  return (
    <Form noValidate onSubmit={form.handleSubmit(aoConfirmar)}>
      <Modal.Header closeButton={!confirmando} closeLabel="Fechar">
        <Modal.Title id="confirmacao-titulo" as="h2" className="h4">
          Confirmar venda
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {erro?.tipo === 'indisponivel' && (
          <ErrorAlert>
            Não foi possível confirmar a venda agora. Verifique sua conexão e
            tente novamente.
          </ErrorAlert>
        )}
        <Campo
          id="confirmacao-parcelas"
          rotulo="Parcelas"
          erro={errors.parcelas}
        >
          {(aria) => (
            <Form.Select {...aria} {...register('parcelas')}>
              {OPCOES_DE_PARCELAS.map((numero) => (
                <option key={numero} value={numero}>
                  {numero}
                </option>
              ))}
            </Form.Select>
          )}
        </Campo>
        <Campo
          id="confirmacao-vencimento"
          rotulo="Primeiro vencimento"
          erro={erroDoVencimento}
          ajuda={`Não pode ser anterior à data da venda (${formatarData(venda.dataVenda)}).`}
          anunciarAjuda={false}
        >
          {(aria) => (
            <Form.Control
              type="date"
              min={venda.dataVenda}
              {...aria}
              {...register('primeiroVencimento')}
            />
          )}
        </Campo>
        <p className="mb-0" aria-live="polite">
          A venda gerará {parcelas} conta(s) a receber
          {dataIsoValida(vencimento)
            ? `, a primeira com vencimento em ${formatarData(vencimento)}.`
            : '.'}
        </p>
      </Modal.Body>
      <Modal.Footer>
        <Button
          type="button"
          variant="outline-dark"
          onClick={aoFechar}
          disabled={confirmando}
        >
          Voltar
        </Button>
        <Button type="submit" variant="primary" disabled={confirmando}>
          {confirmando && (
            <Spinner
              as="span"
              animation="border"
              size="sm"
              aria-hidden="true"
              className="me-2"
            />
          )}
          Confirmar venda
        </Button>
      </Modal.Footer>
    </Form>
  )
}

/**
 * Modal de confirmação da venda (RF-FE-007, "Modal de confirmação"): parcelas
 * de 1 a 12 e primeiro vencimento (padrão: a data da venda). O valor de cada
 * parcela não é calculado aqui: depois de confirmar, a tela mostra as contas
 * devolvidas pelo servidor.
 *
 * @param {object} props
 * @param {{aberta: boolean, venda: object|null, erro: object|null, confirmando: boolean, confirmar: Function, fechar: Function}} props.confirmacao
 */
export function ModalConfirmacao({ confirmacao }) {
  const { aberta, venda, erro, confirmando, confirmar, fechar } = confirmacao
  return (
    <Modal
      show={aberta}
      onHide={confirmando ? undefined : fechar}
      backdrop={confirmando ? 'static' : true}
      keyboard={!confirmando}
      restoreFocus
      centered
      aria-labelledby="confirmacao-titulo"
    >
      {venda && (
        <ConteudoDaConfirmacao
          venda={venda}
          erro={erro}
          confirmando={confirmando}
          aoConfirmar={confirmar}
          aoFechar={fechar}
        />
      )}
    </Modal>
  )
}

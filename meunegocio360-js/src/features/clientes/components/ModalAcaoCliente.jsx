import { ConfirmModal } from '../../../shared/ui/ConfirmModal.jsx'
import { ErrorAlert } from '../../../shared/ui/ErrorAlert.jsx'

const MENSAGEM_HISTORICO =
  'Este cliente possui vendas ou ordens de serviço vinculadas e não pode ser excluído. Você pode inativá-lo.'
const MENSAGEM_INDISPONIVEL =
  'Não foi possível concluir agora. Verifique sua conexão e tente novamente.'

/**
 * Confirmação de inativação e de exclusão (RF-FE-003, "Comportamentos e
 * mensagens"). Com CUSTOMER_HAS_HISTORY, o modal continua aberto com a
 * mensagem de negócio e o botão passa a ser "Inativar cliente".
 */
export function ModalAcaoCliente({ modal, ocupado, aoConfirmar, aoCancelar }) {
  const nome = modal?.cliente.nome ?? ''
  const historico = modal?.falha === 'historico'
  const inativar = modal?.tipo === 'inativar' || historico

  let titulo = 'Inativar cliente?'
  if (modal?.tipo === 'excluir')
    titulo = historico ? 'Não é possível excluir' : 'Excluir cliente?'

  return (
    <ConfirmModal
      show={Boolean(modal)}
      titulo={titulo}
      rotuloConfirmar={inativar ? 'Inativar cliente' : 'Excluir cliente'}
      variantConfirmar={inativar ? 'primary' : 'danger'}
      confirmando={ocupado}
      aoConfirmar={aoConfirmar}
      aoCancelar={aoCancelar}
    >
      {historico && (
        <ErrorAlert className="mb-0">{MENSAGEM_HISTORICO}</ErrorAlert>
      )}
      {!historico && modal?.falha === 'indisponivel' && (
        <ErrorAlert className="mb-3">{MENSAGEM_INDISPONIVEL}</ErrorAlert>
      )}
      {!historico && modal?.tipo === 'excluir' && (
        <p className="mb-0">
          Excluir o cliente <strong>{nome}</strong>? Esta ação não pode ser
          desfeita.
        </p>
      )}
      {!historico && modal?.tipo === 'inativar' && (
        <p className="mb-0">
          Inativar o cliente <strong>{nome}</strong>? Ele deixa de aparecer na
          lista de ativos e nas buscas de outras telas, e pode ser reativado
          depois.
        </p>
      )}
    </ConfirmModal>
  )
}

import { ConfirmModal } from './ConfirmModal.jsx'
import { ErrorAlert } from './ErrorAlert.jsx'

const MENSAGEM_INDISPONIVEL =
  'Não foi possível concluir agora. Verifique sua conexão e tente novamente.'

/**
 * Confirmação de inativação e de exclusão (RF-FE-003 e RF-FE-004,
 * "Comportamentos e mensagens"). Com *_HAS_HISTORY, o modal continua aberto com
 * a mensagem de negócio do recurso e o botão passa a ser "Inativar ...".
 */
export function ModalAcaoPessoa({
  textos,
  modal,
  ocupado,
  aoConfirmar,
  aoCancelar,
}) {
  const nome = modal?.registro.nome ?? ''
  const historico = modal?.falha === 'historico'
  const inativar = modal?.tipo === 'inativar' || historico

  let titulo = textos.tituloInativar
  if (modal?.tipo === 'excluir')
    titulo = historico ? 'Não é possível excluir' : textos.tituloExcluir

  return (
    <ConfirmModal
      show={Boolean(modal)}
      titulo={titulo}
      rotuloConfirmar={inativar ? textos.botaoInativar : textos.botaoExcluir}
      variantConfirmar={inativar ? 'primary' : 'danger'}
      confirmando={ocupado}
      aoConfirmar={aoConfirmar}
      aoCancelar={aoCancelar}
    >
      {historico && (
        <ErrorAlert className="mb-0">{textos.historico}</ErrorAlert>
      )}
      {!historico && modal?.falha === 'indisponivel' && (
        <ErrorAlert className="mb-3">{MENSAGEM_INDISPONIVEL}</ErrorAlert>
      )}
      {!historico && modal?.tipo === 'excluir' && (
        <p className="mb-0">
          {textos.perguntaExcluir} <strong>{nome}</strong>? Esta ação não pode
          ser desfeita.
        </p>
      )}
      {!historico && modal?.tipo === 'inativar' && (
        <p className="mb-0">
          {textos.perguntaInativar} <strong>{nome}</strong>? Ele deixa de
          aparecer na lista de ativos e nas buscas de outras telas, e pode ser
          reativado depois.
        </p>
      )}
    </ConfirmModal>
  )
}

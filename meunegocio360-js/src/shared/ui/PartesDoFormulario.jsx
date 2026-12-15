import Button from 'react-bootstrap/Button'
import Form from 'react-bootstrap/Form'
import Spinner from 'react-bootstrap/Spinner'
import { Link } from 'react-router'
import { ErrorAlert } from './ErrorAlert.jsx'

// Partes comuns dos formulários de cadastro (pessoa, item do catálogo,
// categoria): campo acessível, alerta de falha e botões de envio.

const MENSAGENS_DE_FALHA = {
  invalido:
    'Alguns dados não foram aceitos. Revise o formulário e tente novamente.',
  indisponivel:
    'Não foi possível salvar agora. Verifique sua conexão e tente novamente.',
}

/**
 * Rótulo visível e mensagem ligada por aria-describedby e anunciada (RNF-FE-21, 22).
 * `anunciarAjuda=false` mantém a ajuda ligada ao campo sem anunciá-la a cada
 * mudança (ex.: contador de caracteres).
 */
export function Campo({
  id,
  rotulo,
  opcional = false,
  erro,
  ajuda,
  anunciarAjuda = true,
  children,
}) {
  const idErro = `${id}-erro`
  const idAjuda = `${id}-ajuda`
  const descricao = [erro && idErro, ajuda && idAjuda].filter(Boolean).join(' ')
  return (
    <Form.Group className="mb-3" controlId={id}>
      <Form.Label>
        {rotulo}
        {opcional && <span className="text-body-secondary"> (opcional)</span>}
      </Form.Label>
      {children({
        isInvalid: Boolean(erro),
        'aria-invalid': Boolean(erro),
        'aria-describedby': descricao || undefined,
      })}
      {erro && (
        <Form.Control.Feedback type="invalid" id={idErro} role="alert">
          {erro.message}
        </Form.Control.Feedback>
      )}
      {ajuda && (
        <Form.Text
          id={idAjuda}
          role={anunciarAjuda ? 'status' : undefined}
          className="d-block"
        >
          {ajuda}
        </Form.Text>
      )}
    </Form.Group>
  )
}

/**
 * Alerta da falha de envio (useEnvioDeFormulario), com "Recarregar dados" no
 * conflito de versão e "Tentar novamente" na falha de rede.
 *
 * @param {object} props
 * @param {object} props.textos  textos do cadastro
 * @param {{falha: object|null, enviar: Function, enviando: boolean, recarregarDados: Function, recarregando: boolean}} props.envio
 * @param {Record<string, string>} [props.mensagensProprias]  falhas próprias do recurso
 */
export function FalhaDoFormulario({ textos, envio, mensagensProprias = {} }) {
  const { falha } = envio
  if (!falha) return null

  if (falha.tipo === 'empresa') {
    return (
      <ErrorAlert>
        Cadastre ou ative a empresa para continuar.{' '}
        <Link to="/empresa">Ir para Empresa</Link>
      </ErrorAlert>
    )
  }

  const mensagens = {
    ...MENSAGENS_DE_FALHA,
    versao: textos.alteradoNoFormulario,
    permissao: textos.semPermissao,
    ...mensagensProprias,
  }

  let acao
  if (falha.tipo === 'versao') {
    acao = {
      rotulo: 'Recarregar dados',
      aoClicar: envio.recarregarDados,
      desabilitada: envio.recarregando,
    }
  } else if (falha.tipo === 'indisponivel') {
    acao = {
      rotulo: 'Tentar novamente',
      aoClicar: envio.enviar,
      desabilitada: envio.enviando,
    }
  }

  return <ErrorAlert acao={acao}>{mensagens[falha.tipo]}</ErrorAlert>
}

/** Enviar (desabilitado e com indicador enquanto envia, RNF-FE-25) e Cancelar. */
export function BotoesDoFormulario({
  enviando,
  rotuloEnviar,
  rotuloEnviando,
  rotaCancelar,
}) {
  return (
    <div className="d-flex flex-column flex-sm-row gap-2 mt-2">
      <Button type="submit" variant="primary" disabled={enviando}>
        {enviando ? (
          <>
            <Spinner
              as="span"
              animation="border"
              size="sm"
              aria-hidden="true"
              className="me-2"
            />
            {rotuloEnviando}
          </>
        ) : (
          rotuloEnviar
        )}
      </Button>
      <Link to={rotaCancelar} className="btn btn-outline-dark">
        Cancelar
      </Link>
    </div>
  )
}

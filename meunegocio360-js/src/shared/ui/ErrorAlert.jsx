import { useEffect, useRef } from 'react'
import Alert from 'react-bootstrap/Alert'
import Button from 'react-bootstrap/Button'

/**
 * Mensagem de erro anunciada a leitores de tela (role="alert") que recebe o foco
 * ao aparecer (RNF-FE-22). O prefixo "Erro:" garante que a informação não depende
 * só da cor (RNF-060). Ação opcional, como "Tentar novamente" ou "Recarregar dados"
 * (RNF-FE-29).
 *
 * @param {object} props
 * @param {import('react').ReactNode} props.children  mensagem clara, nunca texto técnico
 * @param {{rotulo: string, aoClicar: () => void, desabilitada?: boolean}} [props.acao]
 */
export function ErrorAlert({ children, acao, className }) {
  const ref = useRef(null)

  useEffect(() => {
    ref.current?.focus()
  }, [children])

  return (
    <Alert
      ref={ref}
      variant="danger"
      role="alert"
      tabIndex={-1}
      transition={false}
      className={className}
    >
      <p className="mb-0">
        <strong>Erro:</strong> {children}
      </p>
      {acao && (
        <Button
          type="button"
          variant="outline-dark"
          className="mt-3"
          onClick={acao.aoClicar}
          disabled={acao.desabilitada}
        >
          {acao.rotulo}
        </Button>
      )}
    </Alert>
  )
}

import Alert from 'react-bootstrap/Alert'
import Button from 'react-bootstrap/Button'
import TelaCarregando from '../../../shared/ui/TelaCarregando.jsx'
import { useEmpresa } from '../hooks/useEmpresa.js'

/**
 * Enquanto a empresa é resolvida, nada da área autenticada é renderizado (sem
 * "flash", RF-FE-002, item 4). Em falha de rede/5xx, oferece "Tentar novamente",
 * como na restauração de sessão (item 2).
 */
export function GuardaEmpresa({ children }) {
  const { estado, recarregar } = useEmpresa()

  if (estado === 'carregando') {
    return <TelaCarregando mensagem="Carregando os dados da empresa…" />
  }

  if (estado === 'erro') {
    return (
      <main className="container min-vh-100 d-flex flex-column align-items-center justify-content-center py-4 text-center">
        <h1>Não foi possível carregar a empresa</h1>
        <Alert variant="danger" role="alert" className="my-3">
          <strong>Erro:</strong> não conseguimos falar com o servidor agora.
          Verifique sua conexão e tente novamente.
        </Alert>
        <Button variant="primary" size="lg" onClick={() => recarregar()}>
          Tentar novamente
        </Button>
      </main>
    )
  }

  return children
}

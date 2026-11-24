import { Link } from 'react-router'
import { useDocumentTitle } from '../lib/useDocumentTitle.js'

/**
 * Página "Acesso negado" (403) exibida pela guarda de perfil (RF-FE-002,
 * "Comportamento das guardas", item 3). Não revela nenhum dado da rota.
 */
export default function AcessoNegado() {
  useDocumentTitle('Acesso negado')

  return (
    <main className="container py-5 text-center">
      <h1>Acesso negado</h1>
      <p className="text-body-secondary">
        Seu perfil não tem permissão para acessar esta página.
      </p>
      <Link to="/">Ir para a página inicial</Link>
    </main>
  )
}

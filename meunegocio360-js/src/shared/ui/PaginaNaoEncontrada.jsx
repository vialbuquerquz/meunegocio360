import { Link } from 'react-router'
import { useDocumentTitle } from '../lib/useDocumentTitle.js'
import { AppFooter } from './AppFooter.jsx'

/**
 * Rota "*": página não encontrada com link para a página inicial (RF-FE-001).
 * Fica fora do AppLayout (é pública), por isso traz o próprio `main` e o
 * rodapé ao fim da janela (RF-FE-006, "Rodapé").
 */
export default function PaginaNaoEncontrada() {
  useDocumentTitle('Página não encontrada')

  return (
    <div className="d-flex flex-column min-vh-100">
      <main
        id="conteudo-principal"
        tabIndex={-1}
        className="mn-main flex-grow-1 container py-5 text-center"
      >
        <h1>Página não encontrada</h1>
        <p className="text-body-secondary">
          O endereço acessado não existe ou foi removido.
        </p>
        <Link to="/">Ir para a página inicial</Link>
      </main>
      <AppFooter />
    </div>
  )
}

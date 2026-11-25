import Button from 'react-bootstrap/Button'

/**
 * Navegação entre páginas de uma listagem paginada pelo servidor (RNF-054).
 * `pagina` começa em 0, como na API (RNF-BE-13). Não aparece com uma só página.
 */
export function Paginacao({
  rotulo,
  pagina,
  totalDePaginas,
  aoMudar,
  desabilitada = false,
}) {
  if (totalDePaginas <= 1) return null

  return (
    <nav
      aria-label={rotulo}
      className="d-flex align-items-center justify-content-between gap-2 mt-3"
    >
      <Button
        type="button"
        variant="outline-dark"
        onClick={() => aoMudar(pagina - 1)}
        disabled={desabilitada || pagina <= 0}
      >
        Anterior
      </Button>
      <span aria-live="polite">
        Página {pagina + 1} de {totalDePaginas}
      </span>
      <Button
        type="button"
        variant="outline-dark"
        onClick={() => aoMudar(pagina + 1)}
        disabled={desabilitada || pagina + 1 >= totalDePaginas}
      >
        Próxima
      </Button>
    </nav>
  )
}

/** Foco padrão após "Voltar ao topo": o conteúdo principal da tela. */
function focarConteudoPrincipal() {
  document.getElementById('conteudo-principal')?.focus({ preventScroll: true })
}

/**
 * Rodapé do sistema (RF-FE-006, "Rodapé"): conteúdo estático, sem requisições,
 * sem dados da API e sem links mortos (RNF-025). Cor `bg-footer` e texto Cinza
 * vêm do tema (RNF-FE-08). Não importa nada de `features/` (RNF-FE-01).
 *
 * @param {{focarAposTopo?: () => void}} props função que leva o foco ao alvo
 *   após rolar ao topo (no layout, o link da marca).
 */
export function AppFooter({ focarAposTopo = focarConteudoPrincipal }) {
  const ano = new Date().getFullYear()

  function voltarAoTopo() {
    const reduzirMovimento = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    window.scrollTo({ top: 0, behavior: reduzirMovimento ? 'auto' : 'smooth' })
    focarAposTopo()
  }

  return (
    <footer className="bg-footer text-body-secondary py-3">
      <div className="container">
        <div className="row gy-2 align-items-center text-center">
          <div className="col-12 col-md-6 text-md-start">
            <p className="mb-0 fw-semibold">MeuNegocio360</p>
            <p className="mb-0">Gestão simples para o seu negócio.</p>
          </div>
          <div className="col-12 col-md-6 d-flex flex-column flex-md-row align-items-center justify-content-md-end gap-md-3">
            <p className="mb-0">© {ano} MeuNegocio360</p>
            <button
              type="button"
              className="btn btn-link"
              onClick={voltarAoTopo}
            >
              Voltar ao topo
            </button>
          </div>
        </div>
      </div>
    </footer>
  )
}

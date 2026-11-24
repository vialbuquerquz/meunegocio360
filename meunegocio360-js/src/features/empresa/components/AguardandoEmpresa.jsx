import { useDocumentTitle } from '../../../shared/lib/useDocumentTitle.js'

/**
 * Exibida a perfis que não são ADMIN quando não há empresa ativa (RF-FE-002,
 * "Comportamento das guardas", item 2). Não dá acesso a telas de negócio.
 */
export function AguardandoEmpresa() {
  useDocumentTitle('Aguardando o cadastro da empresa')

  return (
    <main className="container py-5 text-center">
      <h1>Aguardando o cadastro da empresa</h1>
      <p className="text-body-secondary mb-0">
        Ainda não há uma empresa ativa no sistema. Fale com o administrador para
        que ele cadastre ou reative a empresa.
      </p>
    </main>
  )
}

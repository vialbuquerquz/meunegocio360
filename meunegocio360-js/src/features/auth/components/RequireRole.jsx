import { perfilPermitido } from '../../../shared/lib/accessProfiles.js'
import AcessoNegado from '../../../shared/ui/AcessoNegado.jsx'
import { useAuth } from '../hooks/useAuth.js'

/**
 * Guarda de perfil (RF-FE-002, "Comportamento das guardas", item 3). O perfil vem
 * SOMENTE da sessão (`usuario.perfil`). Sem permissão, mostra "Acesso negado" sem
 * renderizar os filhos, portanto sem nenhuma requisição de dados. É apenas UX:
 * a autorização real é do backend (RNF-FE-13, RNF-FE-16).
 *
 * @param {{perfis: readonly string[], children: import('react').ReactNode}} props
 */
export function RequireRole({ perfis, children }) {
  const { usuario } = useAuth()

  if (!perfilPermitido(usuario?.perfil, perfis)) {
    return <AcessoNegado />
  }

  return children
}

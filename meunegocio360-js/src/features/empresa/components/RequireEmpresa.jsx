import { Navigate, Outlet } from 'react-router'
import { ACCESS_PROFILES } from '../../../shared/lib/accessProfiles.js'
import { useAuth } from '../../auth/index.js'
import { useEmpresa } from '../hooks/useEmpresa.js'
import { AguardandoEmpresa } from './AguardandoEmpresa.jsx'

/**
 * Guarda das rotas de negócio (RF-FE-002, "Comportamento das guardas", item 2).
 * Sem empresa ativa: ADMIN vai ao primeiro cadastro; os demais perfis veem
 * "Aguardando o cadastro da empresa". Bloqueia também a URL digitada.
 * Os estados "carregando" e "erro" já foram tratados pela GuardaEmpresa.
 */
export function RequireEmpresa() {
  const { estado } = useEmpresa()
  const { usuario } = useAuth()

  if (estado !== 'ativa') {
    return usuario?.perfil === ACCESS_PROFILES.ADMIN ? (
      <Navigate to="/empresa/cadastro" replace />
    ) : (
      <AguardandoEmpresa />
    )
  }

  return <Outlet />
}

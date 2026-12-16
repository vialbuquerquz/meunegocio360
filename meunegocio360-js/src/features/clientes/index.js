// API pública da feature de clientes (RNF-FE-01).
import { lazy } from 'react'
import { ACCESS_PROFILES } from '../../shared/lib/accessProfiles.js'

/** Perfis com acesso a clientes (RF-FE-002, "Perfis e acesso"). */
export const PERFIS_CLIENTES = Object.freeze([
  ACCESS_PROFILES.ADMIN,
  ACCESS_PROFILES.OPERADOR_COMERCIAL,
])

// Seletor reutilizável pelas telas que referenciam clientes (vendas, OS...).
export { ClienteSelect } from './components/ClienteSelect.jsx'
export { useClienteResumo } from './hooks/useClienteResumo.js'

// Páginas carregadas sob demanda (RNF-FE-05).
export const ListaClientesPage = lazy(
  () => import('./pages/ListaClientesPage.jsx'),
)
export const NovoClientePage = lazy(() => import('./pages/NovoClientePage.jsx'))
export const EditarClientePage = lazy(
  () => import('./pages/EditarClientePage.jsx'),
)

// Rota de apoio do seletor: só existe em desenvolvimento (fora do build de produção).
export const ClienteSelectDemoPage = import.meta.env.DEV
  ? lazy(() => import('./pages/ClienteSelectDemoPage.jsx'))
  : null

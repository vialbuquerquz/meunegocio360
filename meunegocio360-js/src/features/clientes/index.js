// API pública da feature de clientes (RNF-FE-01).
import { lazy } from 'react'
import { PERFIS } from '../../shared/lib/perfis.js'

/** Perfis com acesso a clientes (RF-FE-002, "Perfis e acesso"). */
export const PERFIS_CLIENTES = Object.freeze([
  PERFIS.ADMIN,
  PERFIS.OPERADOR_COMERCIAL,
])

// Seletor reutilizável pelas telas que referenciam clientes (vendas, OS...).
export { ClienteSelect } from './components/ClienteSelect.jsx'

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

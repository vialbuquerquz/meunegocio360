// API pública da feature de fornecedores (RNF-FE-01).
import { lazy } from 'react'
import { ACCESS_PROFILES } from '../../shared/lib/accessProfiles.js'

/**
 * Perfis com acesso a fornecedores (RF-FE-004, "Telas e rotas"): o inverso de
 * clientes — o OPERADOR_COMERCIAL não acessa.
 */
export const PERFIS_FORNECEDORES = Object.freeze([
  ACCESS_PROFILES.ADMIN,
  ACCESS_PROFILES.OPERADOR_FINANCEIRO,
])

// Seletor reutilizável pelas telas que referenciam fornecedores (compras, contas a pagar).
export { FornecedorSelect } from './components/FornecedorSelect.jsx'

// Páginas carregadas sob demanda (RNF-FE-05).
export const ListaFornecedoresPage = lazy(
  () => import('./pages/ListaFornecedoresPage.jsx'),
)
export const NovoFornecedorPage = lazy(
  () => import('./pages/NovoFornecedorPage.jsx'),
)
export const EditarFornecedorPage = lazy(
  () => import('./pages/EditarFornecedorPage.jsx'),
)

// Rota de apoio do seletor: só existe em desenvolvimento (fora do build de produção).
export const FornecedorSelectDemoPage = import.meta.env.DEV
  ? lazy(() => import('./pages/FornecedorSelectDemoPage.jsx'))
  : null

// API pública da feature da empresa (RNF-FE-01).
import { lazy } from 'react'

export { EmpresaProvider } from './context/EmpresaProvider.jsx'
export { GuardaEmpresa } from './components/GuardaEmpresa.jsx'
export { RequireEmpresa } from './components/RequireEmpresa.jsx'
export { useEmpresa } from './hooks/useEmpresa.js'

// Páginas carregadas sob demanda (RNF-FE-05).
export const EmpresaPage = lazy(() => import('./pages/EmpresaPage.jsx'))
export const CadastroEmpresaPage = lazy(
  () => import('./pages/CadastroEmpresaPage.jsx'),
)

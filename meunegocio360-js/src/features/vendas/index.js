// API pública da feature de vendas (RNF-FE-01).
import { lazy } from 'react'
import { ACCESS_PROFILES } from '../../shared/lib/accessProfiles.js'

/** Perfis com acesso a vendas (RF-FE-007, "Telas e rotas"). */
export const PERFIS_VENDAS = Object.freeze([
  ACCESS_PROFILES.ADMIN,
  ACCESS_PROFILES.OPERADOR_COMERCIAL,
])

// Páginas carregadas sob demanda (RNF-FE-05).
export const ListaVendasPage = lazy(() => import('./pages/ListaVendasPage.jsx'))
export const NovaVendaPage = lazy(() => import('./pages/NovaVendaPage.jsx'))
export const VendaPage = lazy(() => import('./pages/VendaPage.jsx'))

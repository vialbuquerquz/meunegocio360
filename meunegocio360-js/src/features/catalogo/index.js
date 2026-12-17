// API pública da feature de catálogo (RNF-FE-01).
import { lazy } from 'react'
import { ACCESS_PROFILES } from '../../shared/lib/accessProfiles.js'

/** Perfis com acesso ao catálogo (RF-FE-005, "Telas e rotas"). */
export const PERFIS_CATALOGO = Object.freeze([
  ACCESS_PROFILES.ADMIN,
  ACCESS_PROFILES.OPERADOR_COMERCIAL,
])

// Seletor reutilizável por vendas, compras e estoque (estoque: tipo="PRODUTO").
export { ItemCatalogoSelect } from './components/ItemCatalogoSelect.jsx'
export { TIPO_ITEM } from './tipos.js'
// Selo "Produto"/"Serviço" para telas que exibem itens (ex.: linhas da venda).
export { SeloTipo } from './components/SeloTipo.jsx'

// Páginas carregadas sob demanda (RNF-FE-05).
export const ListaCatalogoPage = lazy(
  () => import('./pages/ListaCatalogoPage.jsx'),
)
export const NovoItemPage = lazy(() => import('./pages/NovoItemPage.jsx'))
export const EditarItemPage = lazy(() => import('./pages/EditarItemPage.jsx'))
export const CategoriasPage = lazy(() => import('./pages/CategoriasPage.jsx'))

// Rota de apoio do seletor: só existe em desenvolvimento (fora do build de produção).
export const ItemSelectDemoPage = import.meta.env.DEV
  ? lazy(() => import('./pages/ItemSelectDemoPage.jsx'))
  : null

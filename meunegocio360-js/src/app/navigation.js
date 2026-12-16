import { PERFIS_CATALOGO } from '../features/catalogo/index.js'
import { PERFIS_CLIENTES } from '../features/clientes/index.js'
import { PERFIS_FORNECEDORES } from '../features/fornecedores/index.js'
import { PERFIS_VENDAS } from '../features/vendas/index.js'
import {
  ACCESS_PROFILES,
  TODOS_OS_PERFIS,
} from '../shared/lib/accessProfiles.js'

// Configuração central do menu (RF-FE-006, "Menu por perfil"): fonte única de
// itens (rótulo, rota, perfis), na ordem da tabela do requisito. Cada RF de
// módulo acrescenta o seu item quando for entregue (Fornecedores, Catálogo...).
export const navigationItems = Object.freeze([
  { rotulo: 'Início', para: '/', perfis: TODOS_OS_PERFIS },
  // Vendas logo após Início, como na tabela de grupos do RF-FE-006 (RF-FE-007).
  { rotulo: 'Vendas', para: '/vendas', perfis: PERFIS_VENDAS },
  { rotulo: 'Clientes', para: '/clientes', perfis: PERFIS_CLIENTES },
  {
    rotulo: 'Fornecedores',
    para: '/fornecedores',
    perfis: PERFIS_FORNECEDORES,
  },
  { rotulo: 'Catálogo', para: '/catalogo', perfis: PERFIS_CATALOGO },
  { rotulo: 'Empresa', para: '/empresa', perfis: TODOS_OS_PERFIS },
])

// Sem empresa ativa, o ADMIN vê só o primeiro cadastro (RF-FE-006 e RF-FE-002,
// "Comportamento das guardas"); nenhum item leva a redirecionamento automático.
export const itemCadastrarEmpresa = Object.freeze({
  rotulo: 'Cadastrar empresa',
  para: '/empresa/cadastro',
  perfis: Object.freeze([ACCESS_PROFILES.ADMIN]),
})

/**
 * Itens visíveis para o perfil da sessão. Itens não permitidos não são exibidos
 * (RNF-FE-16); é apenas UX: as guardas de rota e o backend continuam valendo.
 */
export function itensDeNavegacao(perfil, empresaAtiva) {
  const itens = empresaAtiva ? navigationItems : [itemCadastrarEmpresa]
  return itens.filter((item) => item.perfis.includes(perfil))
}

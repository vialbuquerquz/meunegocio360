import { PERFIS_CLIENTES } from '../features/clientes/index.js'
import { TODOS_OS_PERFIS } from '../shared/lib/perfis.js'

// Itens do menu por perfil (RF-FE-002, "Perfis e acesso"). Cada RF seguinte
// acrescenta o seu item (Clientes, Fornecedores, Catálogo) com os perfis da matriz.
export const ITENS_DO_MENU = Object.freeze([
  { rotulo: 'Início', para: '/', perfis: TODOS_OS_PERFIS },
  { rotulo: 'Empresa', para: '/empresa', perfis: TODOS_OS_PERFIS },
  { rotulo: 'Clientes', para: '/clientes', perfis: PERFIS_CLIENTES },
])

/** Itens visíveis para o perfil da sessão. */
export function itensDoPerfil(perfil) {
  return ITENS_DO_MENU.filter((item) => item.perfis.includes(perfil))
}

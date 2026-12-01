// Perfis de acesso vindos de `usuario.perfil` na sessão (RF-FE-002, "Perfis e acesso").
// Centralizados aqui: nenhum outro arquivo escreve o nome de um perfil como texto solto.

export const ACCESS_PROFILES = Object.freeze({
  ADMIN: 'ADMIN',
  OPERADOR_COMERCIAL: 'OPERADOR_COMERCIAL',
  OPERADOR_FINANCEIRO: 'OPERADOR_FINANCEIRO',
})

export const TODOS_OS_PERFIS = Object.freeze(Object.values(ACCESS_PROFILES))

const ROTULOS = {
  [ACCESS_PROFILES.ADMIN]: 'Administrador',
  [ACCESS_PROFILES.OPERADOR_COMERCIAL]: 'Operador comercial',
  [ACCESS_PROFILES.OPERADOR_FINANCEIRO]: 'Operador financeiro',
}

/** Nome legível do perfil, para exibição. */
export function rotuloDoPerfil(perfil) {
  return ROTULOS[perfil] ?? perfil
}

/** Indica se o perfil está na lista de perfis permitidos. */
export function perfilPermitido(perfil, permitidos) {
  return permitidos.includes(perfil)
}

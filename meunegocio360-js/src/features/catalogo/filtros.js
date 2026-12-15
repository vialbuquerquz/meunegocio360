import { TIPO_ITEM } from './tipos.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Filtros extras do catálogo na URL (`?tipo=&categoriaId=`, RNF-FE-27). Valores
 * inválidos na URL são ignorados. Os filtros são aplicados pela API, nunca no
 * navegador sobre uma lista completa (RF-FE-005, "Pontos de atenção").
 */
export const FILTROS_DO_CATALOGO = Object.freeze({
  tipo: { valido: (valor) => Object.hasOwn(TIPO_ITEM, valor) },
  categoriaId: { valido: (valor) => UUID.test(valor) },
})

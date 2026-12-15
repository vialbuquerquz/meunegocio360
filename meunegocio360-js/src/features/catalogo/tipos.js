// Tipos de item do catálogo (RF-BE-005, RN-02): produtos e serviços no mesmo
// catálogo, distinguidos pelo campo `tipo`.
export const TIPO_ITEM = Object.freeze({
  PRODUTO: 'PRODUTO',
  SERVICO: 'SERVICO',
})

/** Rótulo do selo e das opções (o tipo nunca é comunicado só por cor, RNF-060). */
export const ROTULO_DO_TIPO = Object.freeze({
  [TIPO_ITEM.PRODUTO]: 'Produto',
  [TIPO_ITEM.SERVICO]: 'Serviço',
})

/** Unidade padrão por tipo (RF-FE-005, "Formulário do item"). */
export const UNIDADE_PADRAO = Object.freeze({
  [TIPO_ITEM.PRODUTO]: 'UN',
  [TIPO_ITEM.SERVICO]: 'H',
})

export const tipoValido = (valor) => Object.hasOwn(TIPO_ITEM, valor)

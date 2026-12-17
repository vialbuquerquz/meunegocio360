// Status da venda (RF-BE-007): nasce rascunho, é confirmada e pode ser cancelada.
export const STATUS_VENDA = Object.freeze({
  RASCUNHO: 'RASCUNHO',
  CONFIRMADA: 'CONFIRMADA',
  CANCELADA: 'CANCELADA',
})

/** Texto do status: a informação nunca depende só da cor (RNF-060). */
export const ROTULO_DO_STATUS = Object.freeze({
  [STATUS_VENDA.RASCUNHO]: 'Rascunho',
  [STATUS_VENDA.CONFIRMADA]: 'Confirmada',
  [STATUS_VENDA.CANCELADA]: 'Cancelada',
})

export const statusValido = (valor) => Object.hasOwn(STATUS_VENDA, valor)

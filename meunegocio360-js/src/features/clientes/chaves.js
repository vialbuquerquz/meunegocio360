// Chaves do TanStack Query de clientes. Toda escrita invalida `CHAVES_CLIENTES.todas`.
export const CHAVES_CLIENTES = Object.freeze({
  todas: ['clientes'],
  busca: (parametros) => ['clientes', 'busca', parametros],
  detalhe: (id) => ['clientes', 'detalhe', id],
})

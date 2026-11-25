// Chamadas HTTP de clientes (RNF-FE-03), conforme o contrato do RF-BE-003.
import { requisicao } from '../../../shared/lib/http.js'

const BASE = '/clientes'
const caminho = (id) => `${BASE}/${encodeURIComponent(id)}`

/**
 * GET /clientes → { content, page, size, totalElements, totalPages } (RNF-BE-13).
 * `q` busca por nome ou documento; `situacao` é ATIVO, INATIVO ou TODOS.
 */
export function listarClientes({ q, situacao, page, size, signal }) {
  const parametros = new URLSearchParams({
    situacao,
    page: String(page),
    size: String(size),
  })
  if (q) parametros.set('q', q)
  return requisicao(`${BASE}?${parametros}`, { signal })
}

/** GET /clientes/{id} */
export function obterCliente(id, { signal } = {}) {
  return requisicao(caminho(id), { signal })
}

/** POST /clientes → 201 com o cliente. */
export function cadastrarCliente(dados) {
  return requisicao(BASE, { method: 'POST', body: dados })
}

/** PUT /clientes/{id}: todos os campos mais a `versao` lida. */
export function atualizarCliente({ id, dados }) {
  return requisicao(caminho(id), { method: 'PUT', body: dados })
}

/** PATCH /clientes/{id}/situacao: `{ ativo, versao }`. */
export function alterarSituacaoCliente({ id, ativo, versao }) {
  return requisicao(`${caminho(id)}/situacao`, {
    method: 'PATCH',
    body: { ativo, versao },
  })
}

/** DELETE /clientes/{id} → 204. */
export function excluirCliente(id) {
  return requisicao(caminho(id), { method: 'DELETE' })
}

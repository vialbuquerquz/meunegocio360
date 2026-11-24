// Chamadas HTTP da empresa (RNF-FE-03), conforme o contrato do RF-BE-002.
import { ApiError, requisicao } from '../../../shared/lib/http.js'

/**
 * GET /empresa → empresa ativa, ou `null` quando não há empresa ativa
 * (404 COMPANY_NOT_REGISTERED é um estado esperado, não um erro: RF-FE-002).
 */
export async function obterEmpresa({ signal } = {}) {
  try {
    return await requisicao('/empresa', { signal })
  } catch (erro) {
    if (erro instanceof ApiError && erro.code === 'COMPANY_NOT_REGISTERED') {
      return null
    }
    throw erro
  }
}

/**
 * GET /empresa/inativas (ADMIN), paginado (RNF-BE-13):
 * { content, page, size, totalElements, totalPages }.
 */
export function listarEmpresasInativas({ page = 0, size = 5, signal } = {}) {
  const parametros = new URLSearchParams({
    page: String(page),
    size: String(size),
  })
  return requisicao(`/empresa/inativas?${parametros}`, { signal })
}

/** POST /empresa (ADMIN) → 201 com a empresa já ativa. */
export function cadastrarEmpresa(dados) {
  return requisicao('/empresa', { method: 'POST', body: dados })
}

/** PUT /empresa/{id} (ADMIN): mesmos campos do cadastro, mais `versao`. */
export function atualizarEmpresa({ id, dados }) {
  return requisicao(`/empresa/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: dados,
  })
}

/** PATCH /empresa/{id}/situacao (ADMIN): `{ ativa, versao }`. */
export function alterarSituacaoEmpresa({ id, ativa, versao }) {
  return requisicao(`/empresa/${encodeURIComponent(id)}/situacao`, {
    method: 'PATCH',
    body: { ativa, versao },
  })
}

// Chamadas HTTP das vendas (RNF-FE-03), conforme o contrato do RF-BE-007.
// Quantidades e valores vão como decimais em string; totais nunca são enviados.
import { requisicao } from '../../../shared/lib/http.js'

const BASE = '/vendas'
const caminho = (id) => `${BASE}/${encodeURIComponent(id)}`

export const vendasApi = Object.freeze({
  /**
   * GET /vendas → { content, page, size, totalElements, totalPages }. Filtros
   * vazios não vão na URL; sem `status`, a API lista todas.
   */
  listar({ page, size, signal, ...filtros }) {
    const parametros = new URLSearchParams({
      page: String(page),
      size: String(size),
    })
    Object.entries(filtros).forEach(([chave, valor]) => {
      if (valor) parametros.set(chave, String(valor))
    })
    return requisicao(`${BASE}?${parametros}`, { signal })
  },

  /** GET /vendas/{id}: itens, contas a receber geradas e histórico. */
  obter(id, { signal } = {}) {
    return requisicao(caminho(id), { signal })
  },

  /** POST /vendas → 201 com o rascunho. */
  criar(dados) {
    return requisicao(BASE, { method: 'POST', body: dados })
  },

  /** PUT /vendas/{id}: todos os campos (os itens são substituídos) e a `versao`. */
  atualizar({ id, dados }) {
    return requisicao(caminho(id), { method: 'PUT', body: dados })
  },

  /** DELETE /vendas/{id} → 204 (somente rascunho). */
  excluir(id) {
    return requisicao(caminho(id), { method: 'DELETE' })
  },

  /** POST /vendas/{id}/confirmacao: `{ versao, parcelas, primeiroVencimento }`. */
  confirmar({ id, dados }) {
    return requisicao(`${caminho(id)}/confirmacao`, {
      method: 'POST',
      body: dados,
    })
  },

  /** POST /vendas/{id}/cancelamento: `{ versao, motivo }`. */
  cancelar({ id, dados }) {
    return requisicao(`${caminho(id)}/cancelamento`, {
      method: 'POST',
      body: dados,
    })
  },
})

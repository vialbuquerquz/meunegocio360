import { requisicao } from './http.js'

/**
 * Chamadas HTTP de um cadastro de pessoas (clientes, fornecedores). Os recursos
 * têm o MESMO contrato (RF-BE-003, RF-BE-004: listagem paginada com `q` e
 * `situacao`, consulta, cadastro, edição com `versao`, situação e exclusão);
 * muda só o caminho. Cada feature cria a sua em `features/<feature>/api`
 * (RNF-FE-03), sobre o cliente HTTP único.
 *
 * @param {string} base  caminho do recurso, ex.: "/clientes"
 */
export function criarApiDeCadastro(base) {
  const caminho = (id) => `${base}/${encodeURIComponent(id)}`

  return Object.freeze({
    /**
     * GET {base} → { content, page, size, totalElements, totalPages } (RNF-BE-13).
     * Filtros extras do recurso (ex.: `tipo` e `categoriaId` do catálogo,
     * RF-BE-005) são repassados à API; os vazios não vão na URL.
     */
    listar({ q, situacao, page, size, signal, ...extras }) {
      const parametros = new URLSearchParams({
        situacao,
        page: String(page),
        size: String(size),
      })
      if (q) parametros.set('q', q)
      Object.entries(extras).forEach(([chave, valor]) => {
        if (valor !== undefined && valor !== null && valor !== '') {
          parametros.set(chave, String(valor))
        }
      })
      return requisicao(`${base}?${parametros}`, { signal })
    },

    /** GET {base}/{id} */
    obter(id, { signal } = {}) {
      return requisicao(caminho(id), { signal })
    },

    /** POST {base} → 201 com o registro. */
    cadastrar(dados) {
      return requisicao(base, { method: 'POST', body: dados })
    },

    /** PUT {base}/{id}: todos os campos mais a `versao` lida. */
    atualizar({ id, dados }) {
      return requisicao(caminho(id), { method: 'PUT', body: dados })
    },

    /** PATCH {base}/{id}/situacao: `{ ativo, versao }`. */
    alterarSituacao({ id, ativo, versao }) {
      return requisicao(`${caminho(id)}/situacao`, {
        method: 'PATCH',
        body: { ativo, versao },
      })
    },

    /** DELETE {base}/{id} → 204. */
    excluir(id) {
      return requisicao(caminho(id), { method: 'DELETE' })
    },
  })
}

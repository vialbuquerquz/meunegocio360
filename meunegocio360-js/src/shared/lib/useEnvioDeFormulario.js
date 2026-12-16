import { useRef, useState } from 'react'
import { ApiError } from './http.js'

/**
 * Envio de um formulário de cadastro (pessoa, item do catálogo, categoria),
 * com o tratamento de erros comum a todos (RF-FE-003, "Comportamentos e
 * mensagens"; RNF-FE-14, 22, 25, 29). Decisões pelo `code` do erro.
 *
 * falha.tipo: 'versao' | 'empresa' | 'permissao' | 'invalido' | 'indisponivel',
 * ou um tipo próprio devolvido por `tratarErroDeNegocio`.
 *
 * @param {object} opcoes
 * @param {import('react-hook-form').UseFormReturn} opcoes.form
 * @param {(corpo: object) => Promise<object>} opcoes.salvar  POST ou PUT
 * @param {(registro: object) => void} opcoes.aoSalvar
 * @param {() => Promise<object|null>} [opcoes.recarregar]  para VERSION_CONFLICT
 * @param {(registro: object) => object} opcoes.valoresDoFormulario  registro → valores
 * @param {Record<string, (valores: object) => string>} [opcoes.mensagensDoServidor]
 *   mensagem de cada campo para os `errors[]` de 400 VALIDATION_ERROR
 * @param {(field: string, valores: object) => ({campo: string, mensagem: string}|null)} [opcoes.erroDoServidor]
 *   alternativa a `mensagensDoServidor` quando o nome do campo na API difere do
 *   formulário (ex.: "itens[2].quantidade" → "itens.2.quantidade", RF-FE-007)
 * @param {(code: string|null, erro: unknown) => (boolean|{tipo: string})} [opcoes.tratarErroDeNegocio]
 *   trata códigos do recurso; devolve true se marcou o erro em um campo, ou
 *   `{ tipo }` para exibir uma falha própria
 * @param {() => void} [opcoes.aoRecarregar]  limpa estados extras após recarregar
 */
export function useEnvioDeFormulario({
  form,
  salvar,
  aoSalvar,
  recarregar,
  valoresDoFormulario,
  mensagensDoServidor = {},
  erroDoServidor,
  tratarErroDeNegocio,
  aoRecarregar,
}) {
  const [falha, setFalha] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [recarregando, setRecarregando] = useState(false)
  // Trava síncrona: dois cliques seguidos geram uma única requisição (RNF-FE-25).
  const enviandoRef = useRef(false)

  function tratarErro(erro) {
    const code = erro instanceof ApiError ? erro.code : null

    const proprio = tratarErroDeNegocio?.(code, erro)
    if (proprio === true) return
    if (proprio) return setFalha(proprio)

    if (code === 'VERSION_CONFLICT') return setFalha({ tipo: 'versao' })
    if (code === 'COMPANY_NOT_ACTIVE') return setFalha({ tipo: 'empresa' })
    if (erro instanceof ApiError && erro.status === 403) {
      return setFalha({ tipo: 'permissao' })
    }
    if (code === 'VALIDATION_ERROR') {
      const valores = form.getValues()
      const traduzir =
        erroDoServidor ??
        ((field) =>
          field in mensagensDoServidor
            ? { campo: field, mensagem: mensagensDoServidor[field](valores) }
            : null)
      const errosDeCampo = erro.errors
        .map(({ field }) => traduzir(field, valores))
        .filter(Boolean)
      errosDeCampo.forEach(({ campo, mensagem }) =>
        form.setError(campo, { type: 'server', message: mensagem }),
      )
      if (errosDeCampo.length > 0) {
        form.setFocus(errosDeCampo[0].campo)
        return
      }
      return setFalha({ tipo: 'invalido' })
    }
    // Rede, timeout, 5xx: o que foi digitado é mantido.
    setFalha({ tipo: 'indisponivel' })
  }

  async function submeter(dados) {
    if (enviandoRef.current) return
    enviandoRef.current = true
    setEnviando(true)
    setFalha(null)
    try {
      aoSalvar(await salvar(dados))
    } catch (erro) {
      tratarErro(erro)
    } finally {
      enviandoRef.current = false
      setEnviando(false)
    }
  }

  // O handleSubmit é montado só no evento: o ref nunca é lido na renderização.
  function enviar(evento) {
    return form.handleSubmit(submeter)(evento)
  }

  /** "Recarregar dados" (409 VERSION_CONFLICT): só descarta a digitação se a pessoa escolher. */
  async function recarregarDados() {
    if (!recarregar) return
    setRecarregando(true)
    try {
      const atual = await recarregar()
      if (atual) form.reset(valoresDoFormulario(atual))
      setFalha(null)
      aoRecarregar?.()
    } catch {
      setFalha({ tipo: 'indisponivel' })
    } finally {
      setRecarregando(false)
    }
  }

  return {
    enviar,
    enviando,
    falha,
    recarregarDados,
    recarregando,
    // Outras ações do mesmo formulário (ex.: confirmar a venda) reutilizam o
    // tratamento de erros e o alerta de falha.
    tratarErro,
    limparFalha: () => setFalha(null),
  }
}

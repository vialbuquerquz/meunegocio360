import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'

/** Filtro de situação das listagens (contrato da API, RNF-BE-13/16). */
export const SITUACAO = Object.freeze({
  ATIVO: 'ATIVO',
  INATIVO: 'INATIVO',
  TODOS: 'TODOS',
})

const SITUACOES = Object.values(SITUACAO)

function paginaValida(texto) {
  const numero = Number.parseInt(texto ?? '', 10)
  return Number.isInteger(numero) && numero >= 0 ? numero : 0
}

const SEM_EXTRAS = Object.freeze({})

/**
 * Busca, situação e página de uma listagem guardadas na URL (`?q=&situacao=&page=`,
 * RNF-FE-27): recarregar a página ou compartilhar o link mantém o resultado.
 * Valores inválidos na URL voltam ao padrão; mudar a busca ou um filtro volta à
 * primeira página. Os valores padrão não são escritos na URL.
 *
 * `extras` declara filtros adicionais da listagem, também na URL (ex.: `tipo` e
 * `categoriaId` do catálogo, RF-FE-005). Cada um tem padrão vazio e uma função
 * `valido` opcional; um valor inválido na URL é ignorado. Passe um objeto
 * estável (constante de módulo).
 *
 * @param {object} [opcoes]
 * @param {string} [opcoes.situacaoPadrao]
 * @param {Record<string, {valido?: (valor: string) => boolean}>} [opcoes.extras]
 */
export function useUrlFilters({
  situacaoPadrao = SITUACAO.ATIVO,
  extras = SEM_EXTRAS,
} = {}) {
  const [parametros, setParametros] = useSearchParams()
  const chavesExtras = Object.keys(extras)

  const filtros = useMemo(() => {
    const situacao = parametros.get('situacao')
    const lidos = {
      q: parametros.get('q') ?? '',
      situacao: SITUACOES.includes(situacao) ? situacao : situacaoPadrao,
      page: paginaValida(parametros.get('page')),
    }
    Object.entries(extras).forEach(([chave, { valido }]) => {
      const valor = parametros.get(chave) ?? ''
      lidos[chave] = valor === '' || !valido || valido(valor) ? valor : ''
    })
    return lidos
  }, [parametros, situacaoPadrao, extras])

  const definir = useCallback(
    (mudancas) => {
      setParametros(
        (atuais) => {
          const proximos = new URLSearchParams(atuais)
          const escrever = (chave, valor, padrao) => {
            if (valor === undefined) return
            if (valor === '' || valor === padrao) proximos.delete(chave)
            else proximos.set(chave, String(valor))
          }
          escrever('q', mudancas.q, '')
          escrever('situacao', mudancas.situacao, situacaoPadrao)
          Object.keys(extras).forEach((chave) =>
            escrever(chave, mudancas[chave], ''),
          )
          // Nova busca ou novo filtro: volta à primeira página.
          const mudouFiltro = ['q', 'situacao', ...Object.keys(extras)].some(
            (chave) => chave in mudancas,
          )
          const pagina = mudancas.page ?? (mudouFiltro ? 0 : undefined)
          escrever('page', pagina, 0)
          return proximos
        },
        { replace: 'q' in mudancas && !('page' in mudancas) },
      )
    },
    [setParametros, situacaoPadrao, extras],
  )

  const limpar = useCallback(
    () => setParametros(new URLSearchParams()),
    [setParametros],
  )

  const filtrado =
    filtros.q !== '' ||
    filtros.situacao !== situacaoPadrao ||
    chavesExtras.some((chave) => filtros[chave] !== '')

  return { filtros, definir, limpar, filtrado }
}

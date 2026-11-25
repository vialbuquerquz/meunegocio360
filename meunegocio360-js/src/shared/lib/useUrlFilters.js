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

/**
 * Busca, situação e página de uma listagem guardadas na URL (`?q=&situacao=&page=`,
 * RNF-FE-27): recarregar a página ou compartilhar o link mantém o resultado.
 * Valores inválidos na URL voltam ao padrão; mudar a busca ou a situação volta à
 * primeira página. Os valores padrão não são escritos na URL.
 */
export function useUrlFilters({ situacaoPadrao = SITUACAO.ATIVO } = {}) {
  const [parametros, setParametros] = useSearchParams()

  const filtros = useMemo(() => {
    const situacao = parametros.get('situacao')
    return {
      q: parametros.get('q') ?? '',
      situacao: SITUACOES.includes(situacao) ? situacao : situacaoPadrao,
      page: paginaValida(parametros.get('page')),
    }
  }, [parametros, situacaoPadrao])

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
          // Nova busca ou novo filtro: volta à primeira página.
          const pagina =
            mudancas.page ??
            ('q' in mudancas || 'situacao' in mudancas ? 0 : undefined)
          escrever('page', pagina, 0)
          return proximos
        },
        { replace: 'q' in mudancas && !('page' in mudancas) },
      )
    },
    [setParametros, situacaoPadrao],
  )

  const limpar = useCallback(
    () => setParametros(new URLSearchParams()),
    [setParametros],
  )

  const filtrado = filtros.q !== '' || filtros.situacao !== situacaoPadrao

  return { filtros, definir, limpar, filtrado }
}

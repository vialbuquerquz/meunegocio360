import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { SITUACAO } from './useUrlFilters.js'

const MAXIMO_DE_SUGESTOES = 10

/**
 * Hooks de dados de um cadastro de pessoas (RNF-FE-04), criados uma vez por
 * feature a partir da sua API (criarApiDeCadastro).
 *
 * - `useBusca` é a busca ÚNICA da lista e do seletor (RF-FE-003, "Seletor"):
 *   cada combinação de parâmetros é uma consulta própria e o `signal` cancela a
 *   anterior, então um resultado atrasado nunca sobrescreve o novo.
 * - Toda escrita invalida as buscas e os detalhes em cache: a lista se atualiza
 *   sem recarregar a página.
 *
 * @param {{recurso: string, api: ReturnType<typeof import('./apiDeCadastro.js').criarApiDeCadastro>}} opcoes
 *   `recurso` é a raiz das chaves do TanStack Query, ex.: "clientes".
 */
export function criarHooksDeCadastro({ recurso, api }) {
  const chaves = Object.freeze({
    todas: [recurso],
    busca: (parametros) => [recurso, 'busca', parametros],
    detalhe: (id) => [recurso, 'detalhe', id],
  })

  /**
   * @param {{q: string, situacao: string, page: number, size: number}} parametros
   * @param {{enabled?: boolean, manterAnterior?: boolean, select?: Function}} [opcoes]
   */
  function useBusca(
    parametros,
    { enabled = true, manterAnterior = false, select } = {},
  ) {
    return useQuery({
      queryKey: chaves.busca(parametros),
      queryFn: ({ signal }) => api.listar({ ...parametros, signal }),
      enabled,
      placeholderData: manterAnterior ? keepPreviousData : undefined,
      select,
    })
  }

  /** Sugestões do seletor: somente ATIVOS, até 10, pela mesma busca da lista. */
  function useSugestoes(termo, enabled) {
    return useBusca(
      {
        q: termo,
        situacao: SITUACAO.ATIVO,
        page: 0,
        size: MAXIMO_DE_SUGESTOES,
      },
      { enabled, select: (pagina) => pagina.content },
    )
  }

  /** Um registro (GET {base}/{id}) para a tela de edição. */
  function useDetalhe(id) {
    return useQuery({
      queryKey: chaves.detalhe(id),
      queryFn: ({ signal }) => api.obter(id, { signal }),
    })
  }

  function useMutacao(mutationFn) {
    const queryClient = useQueryClient()
    return useMutation({
      mutationFn,
      onSettled: () =>
        queryClient.invalidateQueries({ queryKey: chaves.todas }),
    })
  }

  function useCadastrar() {
    return useMutacao(api.cadastrar)
  }

  function useAtualizar() {
    return useMutacao(api.atualizar)
  }

  function useAlterarSituacao() {
    return useMutacao(api.alterarSituacao)
  }

  function useExcluir() {
    return useMutacao(api.excluir)
  }

  return Object.freeze({
    chaves,
    useBusca,
    useSugestoes,
    useDetalhe,
    useCadastrar,
    useAtualizar,
    useAlterarSituacao,
    useExcluir,
  })
}

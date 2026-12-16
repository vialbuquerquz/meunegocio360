import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { vendasApi } from '../api/vendasApi.js'

/** Chaves do TanStack Query das vendas (RNF-FE-04). */
export const CHAVES_VENDAS = Object.freeze({
  todas: ['vendas'],
  buscas: ['vendas', 'busca'],
  busca: (parametros) => ['vendas', 'busca', parametros],
  detalhe: (id) => ['vendas', 'detalhe', id],
})

/** Lista paginada; cada combinação de filtros é uma consulta própria. */
export function useBuscaVendas(parametros, { enabled = true } = {}) {
  return useQuery({
    queryKey: CHAVES_VENDAS.busca(parametros),
    queryFn: ({ signal }) => vendasApi.listar({ ...parametros, signal }),
    enabled,
    placeholderData: keepPreviousData,
  })
}

/** Uma venda com itens, contas geradas e histórico. */
export function useVenda(id) {
  return useQuery({
    queryKey: CHAVES_VENDAS.detalhe(id),
    queryFn: ({ signal }) => vendasApi.obter(id, { signal }),
  })
}

/**
 * Escrita que devolve a venda: o detalhe em cache passa a ser a resposta do
 * servidor (fonte da verdade do total, RF-FE-007) e as listas são atualizadas.
 */
function useEscritaDeVenda(mutationFn) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: (venda) => {
      queryClient.setQueryData(CHAVES_VENDAS.detalhe(venda.id), venda)
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: CHAVES_VENDAS.buscas }),
  })
}

export const useCriarVenda = () => useEscritaDeVenda(vendasApi.criar)
export const useAtualizarVenda = () => useEscritaDeVenda(vendasApi.atualizar)
export const useConfirmarVenda = () => useEscritaDeVenda(vendasApi.confirmar)
export const useCancelarVenda = () => useEscritaDeVenda(vendasApi.cancelar)

/** Exclui o rascunho e tira o detalhe do cache (sem consultá-lo de novo). */
export function useExcluirVenda() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: vendasApi.excluir,
    onSuccess: (_, id) =>
      queryClient.removeQueries({ queryKey: CHAVES_VENDAS.detalhe(id) }),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: CHAVES_VENDAS.buscas }),
  })
}

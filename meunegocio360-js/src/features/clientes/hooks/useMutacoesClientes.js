import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  alterarSituacaoCliente,
  atualizarCliente,
  cadastrarCliente,
  excluirCliente,
} from '../api/clientesApi.js'
import { CHAVES_CLIENTES } from '../chaves.js'

// Escritas de clientes (RNF-FE-04). Depois de cada uma, as buscas e os detalhes
// em cache são invalidados: a lista se atualiza sem recarregar a página.

function useMutacaoDeClientes(mutationFn) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: CHAVES_CLIENTES.todas }),
  })
}

export function useCadastrarCliente() {
  return useMutacaoDeClientes(cadastrarCliente)
}

export function useAtualizarCliente() {
  return useMutacaoDeClientes(atualizarCliente)
}

export function useAlterarSituacaoCliente() {
  return useMutacaoDeClientes(alterarSituacaoCliente)
}

export function useExcluirCliente() {
  return useMutacaoDeClientes(excluirCliente)
}

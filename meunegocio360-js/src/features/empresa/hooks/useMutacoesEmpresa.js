import { useMutation } from '@tanstack/react-query'
import {
  alterarSituacaoEmpresa,
  atualizarEmpresa,
  cadastrarEmpresa,
} from '../api/empresaApi.js'

// Escritas da empresa via TanStack Query (RNF-FE-04). Quem chama atualiza o
// EmpresaProvider com a resposta (definirEmpresa), na ordem que a tela precisa.

export function useCadastrarEmpresa() {
  return useMutation({ mutationFn: cadastrarEmpresa })
}

export function useAtualizarEmpresa() {
  return useMutation({ mutationFn: atualizarEmpresa })
}

export function useAlterarSituacaoEmpresa() {
  return useMutation({ mutationFn: alterarSituacaoEmpresa })
}

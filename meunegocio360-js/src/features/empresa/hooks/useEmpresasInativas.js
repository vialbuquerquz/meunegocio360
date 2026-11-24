import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { listarEmpresasInativas } from '../api/empresaApi.js'

export const TAMANHO_PAGINA_INATIVAS = 5

/**
 * Empresas inativas (GET /empresa/inativas), para o ADMIN reativar uma delas
 * quando não há empresa ativa, mesmo depois de recarregar a página.
 */
export function useEmpresasInativas(pagina) {
  return useQuery({
    queryKey: ['empresas-inativas', pagina],
    queryFn: ({ signal }) =>
      listarEmpresasInativas({
        page: pagina,
        size: TAMANHO_PAGINA_INATIVAS,
        signal,
      }),
    placeholderData: keepPreviousData,
  })
}

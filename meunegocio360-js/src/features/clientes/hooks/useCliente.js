import { useQuery } from '@tanstack/react-query'
import { obterCliente } from '../api/clientesApi.js'
import { CHAVES_CLIENTES } from '../chaves.js'

/** Um cliente (GET /clientes/{id}) para a tela de edição. */
export function useCliente(id) {
  return useQuery({
    queryKey: CHAVES_CLIENTES.detalhe(id),
    queryFn: ({ signal }) => obterCliente(id, { signal }),
  })
}

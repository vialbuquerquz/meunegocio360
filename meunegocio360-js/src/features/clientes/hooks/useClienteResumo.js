import { useQuery } from '@tanstack/react-query'
import { clientesApi } from '../api/clientesApi.js'
import { CADASTRO_CLIENTES } from '../cadastro.js'

const resumo = (cliente) => ({
  id: cliente.id,
  nome: cliente.nome,
  documento: cliente.documento,
})

/**
 * Resumo de um cliente pelo id, no formato do valor do ClienteSelect, para
 * telas que guardam só o `clienteId` (ex.: filtro da lista de vendas na URL,
 * RF-FE-007). Usa a mesma chave de cache do detalhe do cliente.
 *
 * @param {string} id  vazio = não consulta
 */
export function useClienteResumo(id) {
  return useQuery({
    queryKey: CADASTRO_CLIENTES.hooks.chaves.detalhe(id),
    queryFn: ({ signal }) => clientesApi.obter(id, { signal }),
    enabled: Boolean(id),
    select: resumo,
  })
}

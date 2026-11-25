import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { listarClientes } from '../api/clientesApi.js'
import { CHAVES_CLIENTES } from '../chaves.js'

/**
 * Busca de clientes por nome ou documento, ÚNICA para a lista e para o
 * ClienteSelect (RF-FE-003, "Seletor ClienteSelect"): a busca se comporta igual
 * em todas as telas. Cada combinação de parâmetros é uma consulta própria e o
 * `signal` cancela a requisição anterior, então um resultado atrasado nunca
 * sobrescreve o novo.
 *
 * @param {{q: string, situacao: string, page: number, size: number}} parametros
 * @param {{enabled?: boolean, manterAnterior?: boolean}} [opcoes]
 */
export function useBuscaClientes(
  parametros,
  { enabled = true, manterAnterior = false } = {},
) {
  return useQuery({
    queryKey: CHAVES_CLIENTES.busca(parametros),
    queryFn: ({ signal }) => listarClientes({ ...parametros, signal }),
    enabled,
    placeholderData: manterAnterior ? keepPreviousData : undefined,
  })
}

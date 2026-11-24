import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo, useState } from 'react'
import { obterEmpresa } from '../api/empresaApi.js'
import { CHAVE_EMPRESA } from '../chaves.js'
import { EmpresaContext } from './empresaContext.js'

function estadoDa(consulta) {
  // "Tentar novamente" depois de um erro volta a mostrar o carregamento.
  if (consulta.isPending || (consulta.isError && consulta.isFetching)) {
    return 'carregando'
  }
  if (consulta.isError) return 'erro'
  return consulta.data ? 'ativa' : 'ausente'
}

/**
 * Empresa ativa e parâmetros de exibição (RF-FE-002, "Comportamento das guardas").
 *
 * Consulta GET /empresa UMA vez por sessão (staleTime infinito; o logout limpa o
 * cache) e expõe o estado `carregando`, `ativa`, `ausente` (404
 * COMPANY_NOT_REGISTERED) ou `erro`. Nenhum outro componente chama GET /empresa.
 *
 * Como GET /empresa só devolve a empresa ATIVA, a empresa inativada nesta sessão
 * fica guardada em memória (`empresaInativada`) para permitir a reativação.
 */
export function EmpresaProvider({ children }) {
  const queryClient = useQueryClient()
  const consulta = useQuery({
    queryKey: CHAVE_EMPRESA,
    queryFn: ({ signal }) => obterEmpresa({ signal }),
    staleTime: Infinity,
  })
  const [empresaInativada, setEmpresaInativada] = useState(null)

  /** Atualiza o estado com a empresa devolvida por POST, PUT ou PATCH. */
  const definirEmpresa = useCallback(
    (empresa) => {
      setEmpresaInativada(empresa.ativa ? null : empresa)
      queryClient.setQueryData(CHAVE_EMPRESA, empresa.ativa ? empresa : null)
    },
    [queryClient],
  )

  const { refetch } = consulta
  /** Consulta a empresa de novo; devolve a empresa ativa ou null. */
  const recarregar = useCallback(async () => {
    const resultado = await refetch()
    return resultado.data ?? null
  }, [refetch])

  const empresa = consulta.data ?? null
  const estado = estadoDa(consulta)

  const valor = useMemo(
    () => ({
      estado,
      empresa,
      empresaInativada,
      nomeExibicao: empresa ? empresa.nomeFantasia || empresa.razaoSocial : '',
      definirEmpresa,
      recarregar,
    }),
    [estado, empresa, empresaInativada, definirEmpresa, recarregar],
  )

  return (
    <EmpresaContext.Provider value={valor}>{children}</EmpresaContext.Provider>
  )
}

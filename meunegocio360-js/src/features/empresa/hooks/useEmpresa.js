import { useContext } from 'react'
import { EmpresaContext } from '../context/empresaContext.js'

/** Empresa ativa e seu estado, fornecidos pelo EmpresaProvider. */
export function useEmpresa() {
  const contexto = useContext(EmpresaContext)
  if (!contexto) {
    throw new Error('useEmpresa deve ser usado dentro de EmpresaProvider.')
  }
  return contexto
}

import { useEffect, useState } from 'react'

/** Atraso padrão das buscas digitadas (RNF-FE-27). */
export const ATRASO_DA_BUSCA_MS = 400

/** Devolve o valor só depois de `atraso` ms sem alterações. */
export function useDebounce(valor, atraso = ATRASO_DA_BUSCA_MS) {
  const [atrasado, setAtrasado] = useState(valor)

  useEffect(() => {
    const temporizador = setTimeout(() => setAtrasado(valor), atraso)
    return () => clearTimeout(temporizador)
  }, [valor, atraso])

  return atrasado
}

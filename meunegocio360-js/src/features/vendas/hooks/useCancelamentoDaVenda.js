import { useState } from 'react'
import { useNavigate } from 'react-router'
import { ApiError } from '../../../shared/lib/http.js'
import { useCancelarVenda } from './useVendas.js'

/**
 * Cancelamento da venda confirmada (RF-FE-007, "Comportamentos e mensagens"):
 * conta paga ou falha de rede mantêm o modal aberto; conflito de versão ou
 * mudança de status fecham o modal e oferecem "Recarregar dados".
 *
 * falha (fora do modal): 'versao' | 'status' | 'permissao' | 'empresa' | 'invalido'
 *
 * @param {object} venda
 */
export function useCancelamentoDaVenda(venda) {
  const navigate = useNavigate()
  const cancelar = useCancelarVenda()
  const [aberto, setAberto] = useState(false)
  const [erroDoModal, setErroDoModal] = useState(null)
  const [falha, setFalha] = useState(null)

  async function confirmar(motivo) {
    if (cancelar.isPending) return
    setErroDoModal(null)
    try {
      await cancelar.mutateAsync({
        id: venda.id,
        dados: { versao: venda.versao, motivo },
      })
      setAberto(false)
      navigate(`/vendas/${venda.id}`, {
        replace: true,
        state: { mensagemSucesso: 'Venda cancelada.' },
      })
    } catch (erro) {
      const code = erro instanceof ApiError ? erro.code : null
      if (code === 'SALE_HAS_PAID_RECEIVABLES') {
        return setErroDoModal({ tipo: 'contaPaga' })
      }
      if (
        !(erro instanceof ApiError) ||
        erro.status === 0 ||
        erro.status >= 500
      ) {
        return setErroDoModal({ tipo: 'indisponivel' })
      }
      setAberto(false)
      if (code === 'VERSION_CONFLICT') setFalha('versao')
      else if (code === 'SALE_INVALID_STATUS') setFalha('status')
      else if (code === 'COMPANY_NOT_ACTIVE') setFalha('empresa')
      else if (erro.status === 403) setFalha('permissao')
      else setFalha('invalido')
    }
  }

  return {
    aberto,
    cancelando: cancelar.isPending,
    erroDoModal,
    falha,
    abrir: () => {
      setErroDoModal(null)
      setAberto(true)
    },
    fechar: () => {
      if (!cancelar.isPending) setAberto(false)
    },
    confirmar,
    limparFalha: () => setFalha(null),
  }
}

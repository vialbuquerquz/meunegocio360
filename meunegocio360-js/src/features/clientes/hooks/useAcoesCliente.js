import { useState } from 'react'
import { ApiError } from '../../../shared/lib/http.js'
import {
  useAlterarSituacaoCliente,
  useExcluirCliente,
} from './useMutacoesClientes.js'

/**
 * Inativar, reativar e excluir clientes a partir da lista (RF-FE-003,
 * "Comportamentos e mensagens"). Decisões pelo `code` do erro (RNF-FE-14).
 *
 * modal: { tipo: 'inativar' | 'excluir', cliente, falha } — falha 'historico'
 *   (CUSTOMER_HAS_HISTORY: o modal continua aberto e passa a oferecer "Inativar
 *   cliente") ou 'indisponivel' (rede/5xx: confirmar tenta de novo).
 * aviso: { tipo: 'sucesso' | 'atencao' | 'erro' | 'empresa', texto } exibido na lista.
 */
export function useAcoesCliente() {
  const alterarSituacao = useAlterarSituacaoCliente()
  const excluir = useExcluirCliente()
  const [modal, setModal] = useState(null)
  const [aviso, setAviso] = useState(null)

  const ocupado = alterarSituacao.isPending || excluir.isPending

  /** Erros que fecham o modal e viram aviso na lista; devolve false se não tratou. */
  function avisarErro(erro) {
    const code = erro instanceof ApiError ? erro.code : null
    if (code === 'CUSTOMER_NOT_FOUND') {
      setAviso({ tipo: 'atencao', texto: 'Este cliente não existe mais.' })
    } else if (code === 'VERSION_CONFLICT') {
      setAviso({
        tipo: 'atencao',
        texto:
          'Este cliente foi alterado em outro acesso. A lista foi atualizada; confira e tente novamente.',
      })
    } else if (code === 'COMPANY_NOT_ACTIVE') {
      setAviso({ tipo: 'empresa' })
    } else if (erro instanceof ApiError && erro.status === 403) {
      setAviso({
        tipo: 'erro',
        texto: 'Você não tem permissão para alterar clientes.',
      })
    } else {
      return false
    }
    setModal(null)
    return true
  }

  async function mudarSituacao(cliente, ativo) {
    if (ocupado) return
    setAviso(null)
    try {
      await alterarSituacao.mutateAsync({
        id: cliente.id,
        ativo,
        versao: cliente.versao,
      })
      setModal(null)
      setAviso({
        tipo: 'sucesso',
        texto: ativo ? 'Cliente reativado.' : 'Cliente inativado.',
      })
    } catch (erro) {
      if (avisarErro(erro)) return
      if (ativo) {
        setAviso({
          tipo: 'erro',
          texto:
            'Não foi possível reativar o cliente agora. Verifique sua conexão e tente novamente.',
        })
      } else {
        setModal((atual) => atual && { ...atual, falha: 'indisponivel' })
      }
    }
  }

  async function excluirCliente(cliente) {
    if (ocupado) return
    setAviso(null)
    try {
      await excluir.mutateAsync(cliente.id)
      setModal(null)
      setAviso({ tipo: 'sucesso', texto: 'Cliente excluído.' })
    } catch (erro) {
      if (erro instanceof ApiError && erro.code === 'CUSTOMER_HAS_HISTORY') {
        setModal((atual) => atual && { ...atual, falha: 'historico' })
        return
      }
      if (avisarErro(erro)) return
      setModal((atual) => atual && { ...atual, falha: 'indisponivel' })
    }
  }

  function confirmar() {
    if (!modal) return
    // Com histórico, o botão do modal passa a ser "Inativar cliente".
    if (modal.tipo === 'inativar' || modal.falha === 'historico') {
      mudarSituacao(modal.cliente, false)
    } else {
      excluirCliente(modal.cliente)
    }
  }

  return {
    modal,
    aviso,
    ocupado,
    reativandoId: alterarSituacao.isPending
      ? alterarSituacao.variables?.id
      : null,
    pedirInativacao: (cliente) => setModal({ tipo: 'inativar', cliente }),
    pedirExclusao: (cliente) => setModal({ tipo: 'excluir', cliente }),
    reativar: (cliente) => mudarSituacao(cliente, true),
    confirmar,
    cancelar: () => {
      if (!ocupado) setModal(null)
    },
    fecharAviso: () => setAviso(null),
  }
}

import { useState } from 'react'
import { ApiError } from './http.js'

/**
 * Inativar, reativar e excluir registros a partir da lista, comum a todos os
 * cadastros (RF-FE-003, RF-FE-004 e RF-FE-005, "Comportamentos e mensagens"). Decisões
 * pelo `code` do erro (RNF-FE-14), com os códigos e textos do cadastro.
 *
 * modal: { tipo: 'inativar' | 'excluir', registro, falha } — falha 'historico'
 *   (*_HAS_HISTORY: o modal continua aberto e passa a oferecer "Inativar ...")
 *   ou 'indisponivel' (rede/5xx: confirmar tenta de novo).
 * aviso: { tipo: 'sucesso' | 'atencao' | 'erro' | 'empresa', texto } exibido na lista.
 *
 * @param {{textos: object, hooks: object}} cadastro
 */
export function useAcoesDeCadastro({ textos, hooks }) {
  const alterarSituacao = hooks.useAlterarSituacao()
  const excluir = hooks.useExcluir()
  const [modal, setModal] = useState(null)
  const [aviso, setAviso] = useState(null)

  const ocupado = alterarSituacao.isPending || excluir.isPending

  /** Erros que fecham o modal e viram aviso na lista; devolve false se não tratou. */
  function avisarErro(erro) {
    const code = erro instanceof ApiError ? erro.code : null
    if (code === textos.codigos.naoEncontrado) {
      setAviso({ tipo: 'atencao', texto: textos.naoExisteMais })
    } else if (code === 'VERSION_CONFLICT') {
      setAviso({ tipo: 'atencao', texto: textos.alteradoNaLista })
    } else if (code === 'COMPANY_NOT_ACTIVE') {
      setAviso({ tipo: 'empresa' })
    } else if (erro instanceof ApiError && erro.status === 403) {
      setAviso({ tipo: 'erro', texto: textos.semPermissao })
    } else {
      return false
    }
    setModal(null)
    return true
  }

  async function mudarSituacao(registro, ativo) {
    if (ocupado) return
    setAviso(null)
    try {
      await alterarSituacao.mutateAsync({
        id: registro.id,
        ativo,
        versao: registro.versao,
      })
      setModal(null)
      setAviso({
        tipo: 'sucesso',
        texto: ativo ? textos.reativado : textos.inativado,
      })
    } catch (erro) {
      if (avisarErro(erro)) return
      if (ativo) {
        setAviso({ tipo: 'erro', texto: textos.falhaReativar })
      } else {
        setModal((atual) => atual && { ...atual, falha: 'indisponivel' })
      }
    }
  }

  async function excluirRegistro(registro) {
    if (ocupado) return
    setAviso(null)
    try {
      await excluir.mutateAsync(registro.id)
      setModal(null)
      setAviso({ tipo: 'sucesso', texto: textos.excluido })
    } catch (erro) {
      if (erro instanceof ApiError && erro.code === textos.codigos.historico) {
        setModal((atual) => atual && { ...atual, falha: 'historico' })
        return
      }
      if (avisarErro(erro)) return
      setModal((atual) => atual && { ...atual, falha: 'indisponivel' })
    }
  }

  function confirmar() {
    if (!modal) return
    // Com histórico, o botão do modal passa a ser "Inativar ...".
    if (modal.tipo === 'inativar' || modal.falha === 'historico') {
      mudarSituacao(modal.registro, false)
    } else {
      excluirRegistro(modal.registro)
    }
  }

  return {
    modal,
    aviso,
    ocupado,
    reativandoId: alterarSituacao.isPending
      ? alterarSituacao.variables?.id
      : null,
    pedirInativacao: (registro) => setModal({ tipo: 'inativar', registro }),
    pedirExclusao: (registro) => setModal({ tipo: 'excluir', registro }),
    reativar: (registro) => mudarSituacao(registro, true),
    confirmar,
    cancelar: () => {
      if (!ocupado) setModal(null)
    },
    fecharAviso: () => setAviso(null),
  }
}

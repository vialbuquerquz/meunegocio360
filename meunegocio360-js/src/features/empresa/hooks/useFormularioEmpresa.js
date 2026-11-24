import { zodResolver } from '@hookform/resolvers/zod'
import { useCallback, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import {
  formatarCnpj,
  formatarTelefone,
} from '../../../shared/lib/documentos.js'
import { ApiError } from '../../../shared/lib/http.js'
import { FUSO_PADRAO, MOEDA } from '../fusos.js'
import { esquemaEmpresa, MENSAGEM_DO_SERVIDOR, MENSAGENS } from '../schemas.js'

const CAMPOS = Object.keys(MENSAGEM_DO_SERVIDOR)

/** Valores do formulário a partir da empresa da API (CNPJ e telefone com máscara). */
export function valoresDoFormulario(empresa) {
  return {
    razaoSocial: empresa?.razaoSocial ?? '',
    nomeFantasia: empresa?.nomeFantasia ?? '',
    cnpj: formatarCnpj(empresa?.cnpj ?? ''),
    email: empresa?.email ?? '',
    telefone: formatarTelefone(empresa?.telefone ?? ''),
    fusoHorario: empresa?.fusoHorario ?? FUSO_PADRAO,
  }
}

/** Corpo da requisição: só dígitos em CNPJ e telefone, vazio vira null, moeda BRL. */
function paraApi(dados) {
  return {
    razaoSocial: dados.razaoSocial,
    nomeFantasia: dados.nomeFantasia || null,
    cnpj: dados.cnpj,
    email: dados.email || null,
    telefone: dados.telefone || null,
    fusoHorario: dados.fusoHorario,
    moeda: MOEDA,
  }
}

/**
 * Estado e comportamento do formulário da empresa (RF-FE-002, "Comportamentos e
 * mensagens"). Decisões pelo `code` do erro, nunca pelo texto (RNF-FE-14).
 *
 * falha.tipo: 'ativa' | 'versao' | 'permissao' | 'invalido' | 'indisponivel'
 *
 * @param {object} opcoes
 * @param {object|null} opcoes.empresa  dados iniciais (null no primeiro cadastro)
 * @param {(corpo: object) => Promise<object>} opcoes.salvar  POST ou PUT
 * @param {(empresa: object) => void} opcoes.aoSalvar  recebe a resposta da API
 * @param {() => Promise<object|null>} [opcoes.recarregar]  para VERSION_CONFLICT
 */
export function useFormularioEmpresa({
  empresa,
  salvar,
  aoSalvar,
  recarregar,
}) {
  const form = useForm({
    resolver: zodResolver(esquemaEmpresa),
    defaultValues: valoresDoFormulario(empresa),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    // Foco no primeiro campo inválido (RNF-FE-22).
    shouldFocusError: true,
  })
  const { setError, setFocus, reset } = form
  const [falha, setFalha] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [recarregando, setRecarregando] = useState(false)
  // Trava síncrona: dois cliques seguidos geram uma única requisição (RNF-FE-25).
  const enviandoRef = useRef(false)

  function tratarErro(erro) {
    const code = erro instanceof ApiError ? erro.code : null

    if (code === 'COMPANY_CNPJ_DUPLICATE') {
      setError('cnpj', { type: 'server', message: MENSAGENS.cnpjDuplicado })
      setFocus('cnpj')
      return
    }
    if (code === 'COMPANY_ALREADY_ACTIVE') return setFalha({ tipo: 'ativa' })
    if (code === 'VERSION_CONFLICT') return setFalha({ tipo: 'versao' })
    if (erro instanceof ApiError && erro.status === 403) {
      return setFalha({ tipo: 'permissao' })
    }
    if (code === 'VALIDATION_ERROR') {
      const errosDeCampo = erro.errors.filter((e) => CAMPOS.includes(e.field))
      errosDeCampo.forEach(({ field }) =>
        setError(field, {
          type: 'server',
          message: MENSAGEM_DO_SERVIDOR[field],
        }),
      )
      if (errosDeCampo.length > 0) {
        setFocus(errosDeCampo[0].field)
        return
      }
      return setFalha({ tipo: 'invalido' })
    }
    // Rede, timeout, 5xx ou resposta inesperada: o que foi digitado é mantido.
    setFalha({ tipo: 'indisponivel' })
  }

  async function submeter(dados) {
    if (enviandoRef.current) return
    enviandoRef.current = true
    setEnviando(true)
    setFalha(null)
    try {
      const resposta = await salvar(paraApi(dados))
      aoSalvar(resposta)
    } catch (erro) {
      tratarErro(erro)
    } finally {
      enviandoRef.current = false
      setEnviando(false)
    }
  }

  // O handleSubmit é montado só no momento do evento: o ref nunca é lido na renderização.
  function enviar(evento) {
    return form.handleSubmit(submeter)(evento)
  }

  /** "Recarregar dados" (409 VERSION_CONFLICT): só descarta a digitação se a pessoa escolher. */
  const recarregarDados = useCallback(async () => {
    if (!recarregar) return
    setRecarregando(true)
    try {
      const atual = await recarregar()
      if (atual) reset(valoresDoFormulario(atual))
      setFalha(null)
    } catch {
      setFalha({ tipo: 'indisponivel' })
    } finally {
      setRecarregando(false)
    }
  }, [recarregar, reset])

  return {
    form,
    enviar,
    enviando,
    falha,
    recarregarDados,
    recarregando,
  }
}

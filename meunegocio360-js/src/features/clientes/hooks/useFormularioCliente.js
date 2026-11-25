import { zodResolver } from '@hookform/resolvers/zod'
import { useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import {
  DIGITOS_DO_DOCUMENTO,
  formatarDocumento,
  formatarTelefone,
  somenteDigitos,
  TIPO_PESSOA,
} from '../../../shared/lib/documentos.js'
import { ApiError } from '../../../shared/lib/http.js'
import {
  esquemaCliente,
  MENSAGENS,
  mensagemDocumentoInvalido,
} from '../schemas.js'

const CAMPOS = ['tipoPessoa', 'nome', 'documento', 'email', 'telefone']

/** Valores do formulário a partir do cliente da API (documento e telefone com máscara). */
export function valoresDoFormulario(cliente) {
  const tipo = cliente?.tipoPessoa ?? ''
  return {
    tipoPessoa: tipo,
    nome: cliente?.nome ?? '',
    documento: formatarDocumento(cliente?.documento ?? '', tipo),
    email: cliente?.email ?? '',
    telefone: formatarTelefone(cliente?.telefone ?? ''),
  }
}

function mensagemDoServidor(campo, tipo) {
  switch (campo) {
    case 'tipoPessoa':
      return MENSAGENS.tipoPessoa
    case 'nome':
      return MENSAGENS.nomeTamanho
    case 'documento':
      return mensagemDocumentoInvalido(tipo)
    case 'email':
      return MENSAGENS.email
    default:
      return MENSAGENS.telefone
  }
}

/**
 * Estado e comportamento do formulário de cliente (RF-FE-003, "Formulário" e
 * "Comportamentos e mensagens"). Decisões pelo `code` do erro (RNF-FE-14).
 *
 * falha.tipo: 'versao' | 'empresa' | 'permissao' | 'invalido' | 'indisponivel'
 *
 * @param {object} opcoes
 * @param {object|null} opcoes.cliente  dados iniciais (null no cadastro)
 * @param {(corpo: object) => Promise<object>} opcoes.salvar  POST ou PUT
 * @param {(cliente: object) => void} opcoes.aoSalvar
 * @param {() => Promise<object|null>} [opcoes.recarregar]  para VERSION_CONFLICT
 */
export function useFormularioCliente({
  cliente,
  salvar,
  aoSalvar,
  recarregar,
}) {
  const form = useForm({
    resolver: zodResolver(esquemaCliente),
    defaultValues: valoresDoFormulario(cliente),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    shouldFocusError: true, // RNF-FE-22
  })
  const {
    setError,
    setFocus,
    setValue,
    getValues,
    trigger,
    reset,
    getFieldState,
  } = form
  const [falha, setFalha] = useState(null)
  const [avisoDocumento, setAvisoDocumento] = useState(null)
  const [enviando, setEnviando] = useState(false)
  const [recarregando, setRecarregando] = useState(false)
  // Trava síncrona: dois cliques seguidos geram uma única requisição (RNF-FE-25).
  const enviandoRef = useRef(false)

  /**
   * Troca do tipo de pessoa (RF-FE-003, "Formulário"): o documento é remascarado e
   * revalidado; se tiver mais dígitos do que o novo tipo aceita, é limpo com aviso.
   */
  function aoTrocarTipo(evento) {
    const tipo = evento.target.value
    const digitos = somenteDigitos(getValues('documento'))
    if (digitos.length > DIGITOS_DO_DOCUMENTO[tipo]) {
      setValue('documento', '')
      setAvisoDocumento(
        `O documento informado foi apagado porque não é um ${
          tipo === TIPO_PESSOA.FISICA ? 'CPF' : 'CNPJ'
        }. Informe-o novamente.`,
      )
    } else {
      setValue('documento', formatarDocumento(digitos, tipo))
      setAvisoDocumento(null)
    }
    // Revalida se há documento digitado ou se o campo já exibia um erro.
    if (digitos !== '' || getFieldState('documento').invalid) {
      trigger('documento')
    }
  }

  function tratarErro(erro) {
    const code = erro instanceof ApiError ? erro.code : null

    if (code === 'CUSTOMER_DOCUMENT_DUPLICATE') {
      setError('documento', {
        type: 'server',
        message: MENSAGENS.documentoDuplicado,
      })
      setFocus('documento')
      return
    }
    if (code === 'VERSION_CONFLICT') return setFalha({ tipo: 'versao' })
    if (code === 'COMPANY_NOT_ACTIVE') return setFalha({ tipo: 'empresa' })
    if (erro instanceof ApiError && erro.status === 403) {
      return setFalha({ tipo: 'permissao' })
    }
    if (code === 'VALIDATION_ERROR') {
      const tipo = getValues('tipoPessoa')
      const errosDeCampo = erro.errors.filter((e) => CAMPOS.includes(e.field))
      errosDeCampo.forEach(({ field }) =>
        setError(field, {
          type: 'server',
          message: mensagemDoServidor(field, tipo),
        }),
      )
      if (errosDeCampo.length > 0) {
        setFocus(errosDeCampo[0].field)
        return
      }
      return setFalha({ tipo: 'invalido' })
    }
    // Rede, timeout, 5xx: o que foi digitado é mantido.
    setFalha({ tipo: 'indisponivel' })
  }

  async function submeter(dados) {
    if (enviandoRef.current) return
    enviandoRef.current = true
    setEnviando(true)
    setFalha(null)
    try {
      aoSalvar(await salvar(dados))
    } catch (erro) {
      tratarErro(erro)
    } finally {
      enviandoRef.current = false
      setEnviando(false)
    }
  }

  // O handleSubmit é montado só no evento: o ref nunca é lido na renderização.
  function enviar(evento) {
    return form.handleSubmit(submeter)(evento)
  }

  /** "Recarregar dados" (409 VERSION_CONFLICT): só descarta a digitação se a pessoa escolher. */
  async function recarregarDados() {
    if (!recarregar) return
    setRecarregando(true)
    try {
      const atual = await recarregar()
      if (atual) reset(valoresDoFormulario(atual))
      setFalha(null)
      setAvisoDocumento(null)
    } catch {
      setFalha({ tipo: 'indisponivel' })
    } finally {
      setRecarregando(false)
    }
  }

  return {
    form,
    enviar,
    enviando,
    falha,
    avisoDocumento,
    aoTrocarTipo,
    recarregarDados,
    recarregando,
  }
}

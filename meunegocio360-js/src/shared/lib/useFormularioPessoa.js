import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import {
  DIGITOS_DO_DOCUMENTO,
  formatarDocumento,
  formatarTelefone,
  somenteDigitos,
  TIPO_PESSOA,
} from './documentos.js'
import {
  esquemaPessoa,
  MENSAGENS_PESSOA,
  mensagemDocumentoInvalido,
} from './esquemaPessoa.js'
import { useEnvioDeFormulario } from './useEnvioDeFormulario.js'

/** Valores do formulário a partir do registro da API (documento e telefone com máscara). */
function valoresDoFormulario(registro) {
  const tipo = registro?.tipoPessoa ?? ''
  return {
    tipoPessoa: tipo,
    nome: registro?.nome ?? '',
    documento: formatarDocumento(registro?.documento ?? '', tipo),
    email: registro?.email ?? '',
    telefone: formatarTelefone(registro?.telefone ?? ''),
  }
}

/** Mensagem de cada campo para os `errors[]` de 400 VALIDATION_ERROR. */
const MENSAGENS_DO_SERVIDOR = {
  tipoPessoa: () => MENSAGENS_PESSOA.tipoPessoa,
  nome: () => MENSAGENS_PESSOA.nomeTamanho,
  documento: (valores) => mensagemDocumentoInvalido(valores.tipoPessoa),
  email: () => MENSAGENS_PESSOA.email,
  telefone: () => MENSAGENS_PESSOA.telefone,
}

/**
 * Estado e comportamento do formulário de pessoa, comum a clientes e fornecedores
 * (RF-FE-003, "Formulário" e "Comportamentos e mensagens"; RF-FE-004). Decisões
 * pelo `code` do erro (RNF-FE-14); o código de documento duplicado e a mensagem
 * vêm dos textos do cadastro (ex.: CUSTOMER_DOCUMENT_DUPLICATE). O envio e os
 * erros comuns ficam em useEnvioDeFormulario.
 *
 * @param {object} opcoes
 * @param {ReturnType<typeof import('./textosDeCadastro.js').criarTextosDeCadastro>} opcoes.textos
 * @param {object|null} opcoes.registro  dados iniciais (null no cadastro)
 * @param {(corpo: object) => Promise<object>} opcoes.salvar  POST ou PUT
 * @param {(registro: object) => void} opcoes.aoSalvar
 * @param {() => Promise<object|null>} [opcoes.recarregar]  para VERSION_CONFLICT
 */
export function useFormularioPessoa({
  textos,
  registro,
  salvar,
  aoSalvar,
  recarregar,
}) {
  const form = useForm({
    resolver: zodResolver(esquemaPessoa),
    defaultValues: valoresDoFormulario(registro),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    shouldFocusError: true, // RNF-FE-22
  })
  const { setError, setFocus, setValue, getValues, trigger, getFieldState } =
    form
  const [avisoDocumento, setAvisoDocumento] = useState(null)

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

  const envio = useEnvioDeFormulario({
    form,
    salvar,
    aoSalvar,
    recarregar,
    valoresDoFormulario,
    mensagensDoServidor: MENSAGENS_DO_SERVIDOR,
    tratarErroDeNegocio: (code) => {
      if (code !== textos.codigos.duplicado) return false
      setError('documento', { type: 'server', message: textos.duplicado })
      setFocus('documento')
      return true
    },
    aoRecarregar: () => setAvisoDocumento(null),
  })

  return { form, envio, avisoDocumento, aoTrocarTipo }
}

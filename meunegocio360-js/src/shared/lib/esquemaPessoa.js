import { z } from 'zod'
import {
  documentoValido,
  somenteDigitos,
  telefoneValido,
  TIPO_PESSOA,
} from './documentos.js'

// Schema de pessoa dos cadastros de clientes e fornecedores, que têm as mesmas
// regras no backend (ClienteRequest e FornecedorRequest, RF-BE-003 e RF-BE-004),
// sem substituí-las (RNF-FE-20, RNF-020). Documento e telefone saem do schema
// SOMENTE com dígitos (RNF-FE-28): o handleSubmit já recebe o corpo pronto para
// a API. A mensagem de documento duplicado é de cada recurso (textosDeCadastro).

export const MENSAGENS_PESSOA = Object.freeze({
  tipoPessoa: 'Selecione o tipo de pessoa.',
  nome: 'Informe o nome.',
  nomeTamanho: 'O nome deve ter entre 2 e 150 caracteres.',
  documento: 'Informe o documento.',
  cpf: 'CPF inválido.',
  cnpj: 'CNPJ inválido.',
  email: 'Informe um e-mail válido.',
  telefone: 'Informe um telefone válido com DDD.',
})

/** Mensagem de documento inválido para o tipo de pessoa. */
export function mensagemDocumentoInvalido(tipo) {
  return tipo === TIPO_PESSOA.JURIDICA
    ? MENSAGENS_PESSOA.cnpj
    : MENSAGENS_PESSOA.cpf
}

const formatoEmail = z.email()

export const esquemaPessoa = z
  .object({
    tipoPessoa: z.enum(Object.values(TIPO_PESSOA), MENSAGENS_PESSOA.tipoPessoa),
    nome: z
      .string()
      .trim()
      .min(1, MENSAGENS_PESSOA.nome)
      .min(2, MENSAGENS_PESSOA.nomeTamanho)
      .max(150, MENSAGENS_PESSOA.nomeTamanho),
    documento: z.string(),
    email: z
      .string()
      .trim()
      .max(160, MENSAGENS_PESSOA.email)
      .refine(
        (valor) => valor === '' || formatoEmail.safeParse(valor).success,
        MENSAGENS_PESSOA.email,
      ),
    telefone: z
      .string()
      .transform(somenteDigitos)
      .refine(
        (valor) => valor === '' || telefoneValido(valor),
        MENSAGENS_PESSOA.telefone,
      ),
  })
  // O documento depende do tipo de pessoa (CPF ou CNPJ). Validado mesmo quando
  // outros campos têm erro, para todos os erros aparecerem no mesmo envio.
  .superRefine(
    (dados, contexto) => {
      const digitos = somenteDigitos(dados.documento)
      if (digitos === '') {
        contexto.addIssue({
          code: 'custom',
          path: ['documento'],
          message: MENSAGENS_PESSOA.documento,
        })
      } else if (
        Object.values(TIPO_PESSOA).includes(dados.tipoPessoa) &&
        !documentoValido(digitos, dados.tipoPessoa)
      ) {
        contexto.addIssue({
          code: 'custom',
          path: ['documento'],
          message: mensagemDocumentoInvalido(dados.tipoPessoa),
        })
      }
    },
    { when: () => true },
  )
  .transform((dados) => ({
    tipoPessoa: dados.tipoPessoa,
    nome: dados.nome,
    documento: somenteDigitos(dados.documento),
    email: dados.email || null,
    telefone: dados.telefone || null,
  }))

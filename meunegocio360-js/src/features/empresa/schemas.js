import { z } from 'zod'
import {
  cnpjValido,
  somenteDigitos,
  telefoneValido,
} from '../../shared/lib/documentos.js'
import { FUSOS_HORARIOS } from './fusos.js'

// Espelha as regras do EmpresaRequest do backend (RF-BE-002), sem substituí-las
// (RNF-FE-20, RNF-020). CNPJ e telefone saem do schema SOMENTE com dígitos
// (RNF-FE-28): o handleSubmit já recebe os valores prontos para a API.

export const MENSAGENS = Object.freeze({
  razaoSocial: 'Informe a razão social.',
  razaoSocialTamanho: 'A razão social deve ter entre 3 e 150 caracteres.',
  nomeFantasia: 'O nome fantasia deve ter no máximo 150 caracteres.',
  cnpjVazio: 'Informe o CNPJ.',
  cnpj: 'CNPJ inválido.',
  cnpjDuplicado: 'Já existe uma empresa cadastrada com este CNPJ.',
  email: 'Informe um e-mail válido.',
  telefone: 'Informe um telefone válido com DDD.',
  fusoHorario: 'Selecione um fuso horário.',
})

const formatoEmail = z.email()

export const esquemaEmpresa = z.object({
  razaoSocial: z
    .string()
    .trim()
    .min(1, MENSAGENS.razaoSocial)
    .min(3, MENSAGENS.razaoSocialTamanho)
    .max(150, MENSAGENS.razaoSocialTamanho),
  nomeFantasia: z.string().trim().max(150, MENSAGENS.nomeFantasia),
  cnpj: z
    .string()
    .transform(somenteDigitos)
    .pipe(
      z.string().min(1, MENSAGENS.cnpjVazio).refine(cnpjValido, MENSAGENS.cnpj),
    ),
  email: z
    .string()
    .trim()
    .max(160, MENSAGENS.email)
    .refine(
      (valor) => valor === '' || formatoEmail.safeParse(valor).success,
      MENSAGENS.email,
    ),
  telefone: z
    .string()
    .transform(somenteDigitos)
    .refine(
      (valor) => valor === '' || telefoneValido(valor),
      MENSAGENS.telefone,
    ),
  fusoHorario: z.enum(
    FUSOS_HORARIOS.map((fuso) => fuso.id),
    MENSAGENS.fusoHorario,
  ),
})

/**
 * Mensagem exibida para um erro de campo vindo do servidor (400 VALIDATION_ERROR).
 * Usa a mensagem do próprio formulário, nunca o texto técnico do servidor (RNF-FE-29).
 */
export const MENSAGEM_DO_SERVIDOR = Object.freeze({
  razaoSocial: MENSAGENS.razaoSocialTamanho,
  nomeFantasia: MENSAGENS.nomeFantasia,
  cnpj: MENSAGENS.cnpj,
  email: MENSAGENS.email,
  telefone: MENSAGENS.telefone,
  fusoHorario: MENSAGENS.fusoHorario,
})

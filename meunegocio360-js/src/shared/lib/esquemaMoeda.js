import { z } from 'zod'
import {
  DIGITOS_INTEIROS_MAXIMOS,
  moedaBemFormada,
  moedaNegativa,
} from './moeda.js'

const digitosInteiros = (texto) =>
  texto.split(',')[0].replace(/\D/g, '').replace(/^0+/, '').length

/**
 * Campo de valor monetário digitado em pt-BR (RNF-FE-28): obrigatório, não
 * negativo, bem formado e até 9.999.999.999,99. Compartilhado pelo preço do
 * item (RF-FE-005) e pelo preço de cada linha da venda (RF-FE-007). O texto
 * continua em pt-BR: a conversão para a API fica no `transform` de cada schema.
 *
 * @param {{obrigatorio: string, negativo: string, invalido: string, maximo: string}} mensagens
 */
export function campoMoeda(mensagens) {
  return z
    .string()
    .trim()
    .min(1, mensagens.obrigatorio)
    .refine((valor) => !moedaNegativa(valor), mensagens.negativo)
    .refine(moedaBemFormada, mensagens.invalido)
    .refine(
      (valor) => digitosInteiros(valor) <= DIGITOS_INTEIROS_MAXIMOS,
      mensagens.maximo,
    )
}

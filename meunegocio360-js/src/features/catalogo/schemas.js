import { z } from 'zod'
import {
  DIGITOS_INTEIROS_MAXIMOS,
  moedaBemFormada,
  moedaNegativa,
  paraDecimal,
} from '../../shared/lib/moeda.js'
import { TIPO_ITEM } from './tipos.js'

// Espelham as regras do ItemRequest e do CategoriaRequest do backend
// (RF-BE-005, RN-03, RN-04 e RN-06), sem substituí-las (RNF-FE-20, RNF-020).
// O preço sai do schema como decimal em string ("1234.50", RNF-FE-28, RNF-033)
// e o estoque mínimo não existe aqui (RN-07).

export const MENSAGENS_ITEM = Object.freeze({
  tipo: 'Selecione o tipo.',
  codigo: 'O código deve ter no máximo 40 caracteres.',
  nome: 'Informe o nome.',
  nomeTamanho: 'O nome deve ter entre 2 e 150 caracteres.',
  descricao: 'A descrição deve ter no máximo 500 caracteres.',
  unidade: 'Informe a unidade.',
  unidadeFormato: 'A unidade deve ter de 1 a 6 letras ou números.',
  preco: 'Informe o preço.',
  precoNegativo: 'O preço não pode ser negativo.',
  precoInvalido: 'Informe um preço válido, como 1.234,50.',
  precoMaximo: 'O preço deve ser no máximo R$ 9.999.999.999,99.',
  categoria: 'Selecione uma categoria ativa.',
})

const digitosInteiros = (texto) =>
  texto.split(',')[0].replace(/\D/g, '').replace(/^0+/, '').length

export const esquemaItem = z
  .object({
    tipo: z.enum(Object.values(TIPO_ITEM), MENSAGENS_ITEM.tipo),
    codigo: z.string().trim().max(40, MENSAGENS_ITEM.codigo),
    nome: z
      .string()
      .trim()
      .min(1, MENSAGENS_ITEM.nome)
      .min(2, MENSAGENS_ITEM.nomeTamanho)
      .max(150, MENSAGENS_ITEM.nomeTamanho),
    descricao: z.string().trim().max(500, MENSAGENS_ITEM.descricao),
    categoriaId: z.string(),
    unidade: z
      .string()
      .trim()
      .toUpperCase()
      .min(1, MENSAGENS_ITEM.unidade)
      .regex(/^[A-Z0-9]{1,6}$/, MENSAGENS_ITEM.unidadeFormato),
    preco: z
      .string()
      .trim()
      .min(1, MENSAGENS_ITEM.preco)
      .refine((valor) => !moedaNegativa(valor), MENSAGENS_ITEM.precoNegativo)
      .refine(moedaBemFormada, MENSAGENS_ITEM.precoInvalido)
      .refine(
        (valor) => digitosInteiros(valor) <= DIGITOS_INTEIROS_MAXIMOS,
        MENSAGENS_ITEM.precoMaximo,
      ),
  })
  .transform((dados) => ({
    tipo: dados.tipo,
    codigo: dados.codigo || null,
    nome: dados.nome,
    descricao: dados.descricao || null,
    unidade: dados.unidade,
    preco: paraDecimal(dados.preco),
    categoriaId: dados.categoriaId || null,
  }))

export const MENSAGENS_CATEGORIA = Object.freeze({
  nome: 'Informe o nome.',
  nomeTamanho: 'O nome deve ter entre 2 e 80 caracteres.',
})

export const esquemaCategoria = z.object({
  nome: z
    .string()
    .trim()
    .min(1, MENSAGENS_CATEGORIA.nome)
    .min(2, MENSAGENS_CATEGORIA.nomeTamanho)
    .max(80, MENSAGENS_CATEGORIA.nomeTamanho),
})

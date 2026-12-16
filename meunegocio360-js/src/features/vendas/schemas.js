import { z } from 'zod'
import { dataIsoValida } from '../../shared/lib/datas.js'
import { campoMoeda } from '../../shared/lib/esquemaMoeda.js'
import {
  paraDecimal,
  paraDecimalQuantidade,
  quantidadeBemFormada,
  quantidadeEmMilesimos,
} from '../../shared/lib/moeda.js'

// Espelham as regras do VendaRequest, do ConfirmacaoRequest e do
// CancelamentoRequest do backend (RF-BE-007), sem substituí-las (RNF-FE-20,
// RNF-020). Quantidade e preço saem como decimais em string ("2.500",
// "89.90"); nenhum total é enviado (RN-04).

export const ITENS_MAXIMOS = 100
export const MAXIMO_DA_OBSERVACAO = 500
export const PARCELAS_MAXIMAS = 12
export const MOTIVO_MINIMO = 5
export const MOTIVO_MAXIMO = 300
const QUANTIDADE_MAXIMA_EM_MILESIMOS = 999_999_999n

export const MENSAGENS_VENDA = Object.freeze({
  cliente: 'Selecione o cliente.',
  clienteInativo: 'Selecione um cliente ativo.',
  dataVenda: 'Informe a data da venda.',
  observacao: `A observação deve ter no máximo ${MAXIMO_DA_OBSERVACAO} caracteres.`,
  itensMaximos: `A venda pode ter no máximo ${ITENS_MAXIMOS} itens.`,
  semItens: 'Adicione ao menos um item para confirmar a venda.',
  quantidade: 'Informe uma quantidade maior que zero.',
  quantidadeFormato: 'Informe a quantidade com até 3 casas decimais, como 2,5.',
  quantidadeMaxima: 'A quantidade deve ser no máximo 999.999,999.',
  preco: 'Informe o preço.',
  precoNegativo: 'O preço não pode ser negativo.',
  precoInvalido: 'Informe um preço válido, como 1.234,50.',
  precoMaximo: 'O preço deve ser no máximo R$ 9.999.999.999,99.',
  itemInvalido:
    'Este item está inativo ou não existe mais. Remova-o ou escolha outro.',
  parcelas: `Escolha de 1 a ${PARCELAS_MAXIMAS} parcelas.`,
  primeiroVencimento: 'Informe o primeiro vencimento.',
  vencimentoAnterior:
    'O primeiro vencimento não pode ser anterior à data da venda.',
  motivo: 'Informe o motivo do cancelamento.',
  motivoTamanho: `O motivo deve ter entre ${MOTIVO_MINIMO} e ${MOTIVO_MAXIMO} caracteres.`,
})

const campoQuantidade = z
  .string()
  .trim()
  .superRefine((valor, contexto) => {
    const erro = (message) => contexto.addIssue({ code: 'custom', message })
    if (valor === '' || valor.startsWith('-')) {
      return erro(MENSAGENS_VENDA.quantidade)
    }
    if (!quantidadeBemFormada(valor)) {
      return erro(MENSAGENS_VENDA.quantidadeFormato)
    }
    const milesimos = quantidadeEmMilesimos(valor)
    if (milesimos === 0n) return erro(MENSAGENS_VENDA.quantidade)
    if (milesimos > QUANTIDADE_MAXIMA_EM_MILESIMOS) {
      return erro(MENSAGENS_VENDA.quantidadeMaxima)
    }
  })

const linhaDaVenda = z.object({
  // Item escolhido no ItemCatalogoSelect (snapshot exibido na linha).
  item: z.object({ id: z.string() }).passthrough(),
  quantidade: campoQuantidade,
  preco: campoMoeda({
    obrigatorio: MENSAGENS_VENDA.preco,
    negativo: MENSAGENS_VENDA.precoNegativo,
    invalido: MENSAGENS_VENDA.precoInvalido,
    maximo: MENSAGENS_VENDA.precoMaximo,
  }),
})

/** Formulário do rascunho → corpo do POST/PUT (sem a `versao`). */
export const esquemaVenda = z
  .object({
    cliente: z
      .object({ id: z.string() })
      .passthrough()
      .nullable()
      .refine((valor) => valor !== null, MENSAGENS_VENDA.cliente),
    dataVenda: z.string().refine(dataIsoValida, MENSAGENS_VENDA.dataVenda),
    observacao: z
      .string()
      .trim()
      .max(MAXIMO_DA_OBSERVACAO, MENSAGENS_VENDA.observacao),
    itens: z
      .array(linhaDaVenda)
      .max(ITENS_MAXIMOS, MENSAGENS_VENDA.itensMaximos),
  })
  .transform((dados) => ({
    clienteId: dados.cliente.id,
    dataVenda: dados.dataVenda,
    observacao: dados.observacao || null,
    itens: dados.itens.map((linha) => ({
      itemCatalogoId: linha.item.id,
      quantidade: paraDecimalQuantidade(linha.quantidade),
      precoUnitario: paraDecimal(linha.preco),
    })),
  }))

/**
 * Modal de confirmação: parcelas de 1 a 12 e primeiro vencimento não anterior
 * à data da venda (comparação de texto AAAA-MM-DD, sem Date).
 *
 * @param {string} dataVenda  AAAA-MM-DD
 */
export function esquemaConfirmacao(dataVenda) {
  return z.object({
    parcelas: z
      .string()
      .regex(/^(?:[1-9]|1[0-2])$/, MENSAGENS_VENDA.parcelas)
      .transform(Number),
    primeiroVencimento: z
      .string()
      .refine(dataIsoValida, MENSAGENS_VENDA.primeiroVencimento)
      .refine(
        (valor) => valor >= dataVenda,
        MENSAGENS_VENDA.vencimentoAnterior,
      ),
  })
}

export const esquemaCancelamento = z.object({
  motivo: z
    .string()
    .trim()
    .min(1, MENSAGENS_VENDA.motivo)
    .min(MOTIVO_MINIMO, MENSAGENS_VENDA.motivoTamanho)
    .max(MOTIVO_MAXIMO, MENSAGENS_VENDA.motivoTamanho),
})

import {
  moedaEmCentavos,
  quantidadeEmMilesimos,
  totalDaLinhaEmCentavos,
} from '../../shared/lib/moeda.js'

/**
 * Totais derivados dos valores do formulário (nunca guardados em estado):
 * cada linha em centavos (null se a quantidade ou o preço ainda não forem
 * válidos) e a soma das linhas válidas. Inteiros, sem float (RNF-FE-28).
 */
export function calcularTotais(itens) {
  const linhas = itens.map((linha) => {
    const milesimos = quantidadeEmMilesimos(linha.quantidade)
    const centavos = moedaEmCentavos(linha.preco)
    return milesimos === null || centavos === null
      ? null
      : totalDaLinhaEmCentavos(milesimos, centavos)
  })
  const total = linhas.reduce((soma, valor) => soma + (valor ?? 0n), 0n)
  return { linhas, total }
}

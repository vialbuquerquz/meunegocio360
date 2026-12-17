// Valores monetários em pt-BR (RNF-FE-28, RNF-033; RF-FE-005, "Formulário do
// item"). Tudo é feito com TEXTO, nunca com Number/float: "0.1 + 0.2" não
// existe aqui. A API troca decimais em string com ponto e até 2 casas
// ("1234.50"); a tela mostra e recebe vírgula decimal e pontos de milhar.

/** Máximo de dígitos da parte inteira: 9.999.999.999,99 (RN-03 do RF-BE-005). */
export const DIGITOS_INTEIROS_MAXIMOS = 10

const comPontosDeMilhar = (inteiro) =>
  inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.')

/** Remove zeros à esquerda, mantendo um zero quando só houver zeros. */
const semZerosAEsquerda = (digitos) => digitos.replace(/^0+(?=\d)/, '')

/**
 * Máscara de digitação do preço: mantém o sinal de menos (para a validação
 * mostrar "O preço não pode ser negativo."), dígitos, uma vírgula com até 2
 * casas e os pontos de milhar. Aceita "0" e "0,5".
 *
 * mascararMoeda("1234,567") → "1.234,56"; mascararMoeda("-10") → "-10"
 */
export function mascararMoeda(texto) {
  const valor = String(texto ?? '')
  const negativo = valor.trim().startsWith('-')
  const [inteiroBruto, ...decimaisBrutos] = valor
    .replace(/[^\d,]/g, '')
    .split(',')
  const inteiro = semZerosAEsquerda(inteiroBruto).slice(
    0,
    DIGITOS_INTEIROS_MAXIMOS,
  )
  const decimais =
    decimaisBrutos.length > 0 ? decimaisBrutos.join('').slice(0, 2) : null

  // Começar pela vírgula (",5") vira "0,5".
  let resultado = comPontosDeMilhar(
    inteiro === '' && decimais !== null ? '0' : inteiro,
  )
  if (decimais !== null) resultado += `,${decimais}`
  return negativo ? `-${resultado}` : resultado
}

/** Indica se o texto digitado é um valor monetário bem formado (com ou sem sinal). */
export function moedaBemFormada(texto) {
  return /^-?\d+(,\d{0,2})?$/.test(String(texto ?? '').replace(/\./g, ''))
}

/** Indica se o texto digitado é negativo (e diferente de zero). */
export function moedaNegativa(texto) {
  const valor = String(texto ?? '').trim()
  return valor.startsWith('-') && /[1-9]/.test(valor)
}

/**
 * Converte o texto digitado em pt-BR para o decimal em string da API, sem
 * passar por número: "1.234,5" → "1234.50", "0" → "0.00", "-10,00" → "-10.00".
 */
export function paraDecimal(texto) {
  const valor = String(texto ?? '').trim()
  const negativo = moedaNegativa(valor)
  const [inteiroBruto, decimaisBrutos = ''] = valor
    .replace(/[^\d,]/g, '')
    .split(',')
  const inteiro = semZerosAEsquerda(inteiroBruto || '0')
  const decimais = decimaisBrutos.padEnd(2, '0').slice(0, 2)
  return `${negativo ? '-' : ''}${inteiro}.${decimais}`
}

/**
 * Decimal da API ("1234.5" ou "1234.50") → texto do campo em pt-BR
 * ("1.234,50"), para preencher o formulário de edição.
 */
export function paraMascara(decimal) {
  const valor = String(decimal ?? '')
  if (valor === '') return ''
  const negativo = valor.startsWith('-')
  const [inteiro, decimais = ''] = valor.replace('-', '').split('.')
  const texto = `${comPontosDeMilhar(semZerosAEsquerda(inteiro || '0'))},${decimais.padEnd(2, '0').slice(0, 2)}`
  return negativo ? `-${texto}` : texto
}

/** Completa o texto digitado com 2 casas ("1.234,5" → "1.234,50"), ao sair do campo. */
export function normalizarMoeda(texto) {
  if (!moedaBemFormada(texto)) return texto
  return paraMascara(paraDecimal(texto))
}

/** Exibição: decimal da API → "R$ 1.234,50" (RF-FE-005, "Telas e rotas"). */
export function formatarMoeda(decimal) {
  return `R$ ${paraMascara(decimal)}`
}

// ---------------------------------------------------------------- quantidades
// Quantidades de venda (RF-FE-007, "Formulário da venda"): até 3 casas e no
// máximo 999.999,999 (RN-03 do RF-BE-007). Mesma regra do preço: só texto.

/** Máximo de dígitos da parte inteira da quantidade: 999.999,999. */
export const DIGITOS_INTEIROS_DA_QUANTIDADE = 6

/**
 * Máscara de digitação da quantidade: dígitos, uma vírgula com até 3 casas e
 * os pontos de milhar. O sinal de menos é mantido para a validação mostrar a
 * mensagem certa. mascararQuantidade("2,5") → "2,5"; "1234" → "1.234".
 */
export function mascararQuantidade(texto) {
  const valor = String(texto ?? '')
  const negativo = valor.trim().startsWith('-')
  const [inteiroBruto, ...decimaisBrutos] = valor
    .replace(/[^\d,]/g, '')
    .split(',')
  const inteiro = semZerosAEsquerda(inteiroBruto).slice(
    0,
    DIGITOS_INTEIROS_DA_QUANTIDADE,
  )
  const decimais =
    decimaisBrutos.length > 0 ? decimaisBrutos.join('').slice(0, 3) : null
  let resultado = comPontosDeMilhar(
    inteiro === '' && decimais !== null ? '0' : inteiro,
  )
  if (decimais !== null) resultado += `,${decimais}`
  return negativo ? `-${resultado}` : resultado
}

/** Indica se o texto digitado é uma quantidade bem formada (sem sinal). */
export function quantidadeBemFormada(texto) {
  return /^\d+(,\d{0,3})?$/.test(String(texto ?? '').replace(/\./g, ''))
}

/**
 * Quantidade em pt-BR → decimal da API com 3 casas, sem passar por número:
 * "2,5" → "2.500"; "1.234" → "1234.000".
 */
export function paraDecimalQuantidade(texto) {
  const [inteiroBruto, decimaisBrutos = ''] = String(texto ?? '')
    .replace(/[^\d,]/g, '')
    .split(',')
  const inteiro = semZerosAEsquerda(inteiroBruto || '0')
  return `${inteiro}.${decimaisBrutos.padEnd(3, '0').slice(0, 3)}`
}

/**
 * Decimal da API ("2.500") → texto pt-BR sem zeros finais desnecessários
 * ("2,5"; "1.000" → "1"), para o campo e para a exibição.
 */
export function paraMascaraQuantidade(decimal) {
  const valor = String(decimal ?? '')
  if (valor === '') return ''
  const [inteiro, decimais = ''] = valor.split('.')
  const fracao = decimais.replace(/0+$/, '')
  const texto = comPontosDeMilhar(semZerosAEsquerda(inteiro || '0'))
  return fracao ? `${texto},${fracao}` : texto
}

// ---------------------------------------------------------------- cálculo
// Total da venda com inteiros (BigInt), nunca Number/float (RNF-FE-28): a
// quantidade vira milésimos e o preço, centavos. Reproduz a regra do servidor
// (RN-04 do RF-BE-007): total da linha arredondado a 2 casas com half-up e
// total da venda = soma das linhas. 2,5 × 89,90 = 224,75; 1,5 × 0,05 = 0,08.

/** Quantidade digitada em pt-BR → milésimos, ou null se não for válida. */
export function quantidadeEmMilesimos(texto) {
  if (!quantidadeBemFormada(texto)) return null
  return BigInt(paraDecimalQuantidade(texto).replace('.', ''))
}

/** Preço digitado em pt-BR → centavos, ou null se não for válido ou for negativo. */
export function moedaEmCentavos(texto) {
  if (!moedaBemFormada(texto) || moedaNegativa(texto)) return null
  return BigInt(paraDecimal(texto).replace(/^-/, '').replace('.', ''))
}

/** Total da linha em centavos: milésimos × centavos ÷ 1000, half-up. */
export function totalDaLinhaEmCentavos(milesimos, centavos) {
  return (milesimos * centavos + 500n) / 1000n
}

/** Centavos → decimal da API ("37475" → "374.75"). */
export function centavosParaDecimal(centavos) {
  const texto = centavos.toString().padStart(3, '0')
  return `${texto.slice(0, -2)}.${texto.slice(-2)}`
}

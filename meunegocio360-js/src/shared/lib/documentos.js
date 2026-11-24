// Máscaras e validações de CNPJ e telefone (RNF-FE-28). Funções únicas da aplicação:
// os valores são exibidos com máscara, mas enviados à API somente com dígitos.

/** Remove tudo o que não é dígito (ex.: ao colar um valor com letras ou pontuação). */
export function somenteDigitos(valor) {
  return String(valor ?? '').replace(/\D/g, '')
}

/** Aplica a máscara 00.000.000/0000-00 aos dígitos digitados (no máximo 14). */
export function formatarCnpj(valor) {
  const d = somenteDigitos(valor).slice(0, 14)
  if (d.length <= 2) return d
  if (d.length <= 5) return `${d.slice(0, 2)}.${d.slice(2)}`
  if (d.length <= 8) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5)}`
  if (d.length <= 12) {
    return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8)}`
  }
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`
}

function digitoVerificadorCnpj(base) {
  const pesos =
    base.length === 12
      ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
      : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
  const soma = pesos.reduce(
    (total, peso, i) => total + Number(base[i]) * peso,
    0,
  )
  const resto = soma % 11
  return resto < 2 ? 0 : 11 - resto
}

/** CNPJ com 14 dígitos e dígitos verificadores corretos (aceita valor com máscara). */
export function cnpjValido(valor) {
  const d = somenteDigitos(valor)
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false
  const primeiro = digitoVerificadorCnpj(d.slice(0, 12))
  const segundo = digitoVerificadorCnpj(d.slice(0, 12) + primeiro)
  return d.endsWith(`${primeiro}${segundo}`)
}

/** Aplica a máscara (00) 0000-0000 ou (00) 00000-0000 (no máximo 11 dígitos). */
export function formatarTelefone(valor) {
  const d = somenteDigitos(valor).slice(0, 11)
  if (d.length === 0) return ''
  if (d.length <= 2) return `(${d}`
  const ddd = `(${d.slice(0, 2)}) `
  const numero = d.slice(2)
  if (numero.length <= 4) return `${ddd}${numero}`
  const corte = numero.length === 9 ? 5 : 4
  return `${ddd}${numero.slice(0, corte)}-${numero.slice(corte)}`
}

/** Telefone com DDD: 10 ou 11 dígitos (aceita valor com máscara). */
export function telefoneValido(valor) {
  const tamanho = somenteDigitos(valor).length
  return tamanho === 10 || tamanho === 11
}

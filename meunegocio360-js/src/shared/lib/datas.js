// Datas exibidas em pt-BR (RF-FE-007, "Escopo"; reutilizadas pelos RF-FE-008 a
// RF-FE-011). Datas puras da API ("2026-12-10") são só reformatadas, sem
// passar por Date, para nunca mudarem de dia por causa do fuso. Instantes
// (ISO 8601 em UTC, RNF-033) são exibidos no fuso da empresa.

const DATA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/

/** "2026-12-10" → "10/12/2026"; texto fora do formato é devolvido como veio. */
export function formatarData(data) {
  const partes = DATA_ISO.exec(String(data ?? ''))
  return partes ? `${partes[3]}/${partes[2]}/${partes[1]}` : String(data ?? '')
}

/** Indica se o texto é uma data AAAA-MM-DD existente no calendário. */
export function dataIsoValida(texto) {
  const partes = DATA_ISO.exec(String(texto ?? ''))
  if (!partes) return false
  const [, ano, mes, dia] = partes.map(Number)
  const data = new Date(Date.UTC(ano, mes - 1, dia))
  return (
    data.getUTCFullYear() === ano &&
    data.getUTCMonth() === mes - 1 &&
    data.getUTCDate() === dia
  )
}

/** Data de hoje (AAAA-MM-DD) no fuso informado, ex.: o da empresa. */
export function hojeNoFuso(fusoHorario) {
  // en-CA formata como AAAA-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: fusoHorario,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

/** Instante ISO → "10/12/2026" no fuso informado. */
export function formatarDataDoInstante(instante, fusoHorario) {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: fusoHorario,
    dateStyle: 'short',
  }).format(new Date(instante))
}

/** Instante ISO → "10/12/2026 14:30" no fuso informado. */
export function formatarDataHora(instante, fusoHorario) {
  const data = new Date(instante)
  const dia = formatarDataDoInstante(instante, fusoHorario)
  const hora = new Intl.DateTimeFormat('pt-BR', {
    timeZone: fusoHorario,
    timeStyle: 'short',
  }).format(data)
  return `${dia} ${hora}`
}

// Fusos horários brasileiros (IANA) mais UTC (RF-FE-002, "Formulário da empresa").
export const FUSO_PADRAO = 'America/Sao_Paulo'

export const FUSOS_HORARIOS = Object.freeze([
  { id: 'America/Noronha', rotulo: 'Fernando de Noronha (UTC−2)' },
  { id: 'America/Sao_Paulo', rotulo: 'Brasília / São Paulo (UTC−3)' },
  { id: 'America/Bahia', rotulo: 'Bahia (UTC−3)' },
  { id: 'America/Fortaleza', rotulo: 'Fortaleza (UTC−3)' },
  { id: 'America/Recife', rotulo: 'Recife (UTC−3)' },
  { id: 'America/Maceio', rotulo: 'Maceió (UTC−3)' },
  { id: 'America/Araguaina', rotulo: 'Araguaína (UTC−3)' },
  { id: 'America/Belem', rotulo: 'Belém (UTC−3)' },
  { id: 'America/Santarem', rotulo: 'Santarém (UTC−3)' },
  { id: 'America/Manaus', rotulo: 'Manaus (UTC−4)' },
  { id: 'America/Cuiaba', rotulo: 'Cuiabá (UTC−4)' },
  { id: 'America/Campo_Grande', rotulo: 'Campo Grande (UTC−4)' },
  { id: 'America/Porto_Velho', rotulo: 'Porto Velho (UTC−4)' },
  { id: 'America/Boa_Vista', rotulo: 'Boa Vista (UTC−4)' },
  { id: 'America/Rio_Branco', rotulo: 'Rio Branco (UTC−5)' },
  { id: 'America/Eirunepe', rotulo: 'Eirunepé (UTC−5)' },
  { id: 'UTC', rotulo: 'UTC' },
])

export const MOEDA = 'BRL'

/** Rótulo legível de um fuso (o próprio identificador, se desconhecido). */
export function rotuloDoFuso(id) {
  return FUSOS_HORARIOS.find((fuso) => fuso.id === id)?.rotulo ?? id
}

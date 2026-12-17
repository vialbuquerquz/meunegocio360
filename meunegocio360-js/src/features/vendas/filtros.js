import { dataIsoValida } from '../../shared/lib/datas.js'
import { statusValido } from './status.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Filtros da lista de vendas na URL (`?status=&clienteId=&de=&ate=`, além de
 * `q` e `page`; RF-FE-007, "Telas e rotas"; RNF-FE-27). Status vazio = Todas.
 * Valores inválidos na URL são ignorados.
 */
export const FILTROS_DE_VENDAS = Object.freeze({
  status: { valido: statusValido },
  clienteId: { valido: (valor) => UUID.test(valor) },
  de: { valido: dataIsoValida },
  ate: { valido: dataIsoValida },
})

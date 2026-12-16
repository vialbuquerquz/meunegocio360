import Table from 'react-bootstrap/Table'
import { Link } from 'react-router'
import { formatarData } from '../../../shared/lib/datas.js'
import { formatarMoeda } from '../../../shared/lib/moeda.js'
import { STATUS_VENDA } from '../status.js'
import { SeloStatusVenda } from './SeloStatusVenda.jsx'

const totalNaLista = (total) =>
  total === 1 ? '1 venda encontrada' : `${total} vendas encontradas`

/**
 * Tabela da lista de vendas (RF-FE-007, "Telas e rotas"): nº ("—" no
 * rascunho), data, cliente, total, status e ação Abrir. A venda cancelada tem
 * o valor riscado E o texto "Cancelada" (nunca só a cor, RNF-060). Rola dentro
 * do próprio contêiner em telas pequenas (RNF-061).
 */
export function TabelaVendas({ vendas, total }) {
  return (
    <Table responsive hover className="align-middle mb-0">
      <caption className="caption-top">{totalNaLista(total)}</caption>
      <thead>
        <tr>
          <th scope="col">Nº</th>
          <th scope="col">Data</th>
          <th scope="col">Cliente</th>
          <th scope="col" className="text-end">
            Total
          </th>
          <th scope="col">Status</th>
          <th scope="col">
            <span className="visually-hidden">Ações</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {vendas.map((venda) => {
          const cancelada = venda.status === STATUS_VENDA.CANCELADA
          const descricao = venda.numero
            ? `venda nº ${venda.numero}`
            : `rascunho de ${venda.cliente.nome}`
          return (
            <tr key={venda.id}>
              <th scope="row" className="text-nowrap">
                {venda.numero ?? '—'}
              </th>
              <td className="text-nowrap">{formatarData(venda.dataVenda)}</td>
              <td>{venda.cliente.nome}</td>
              <td className="text-end text-nowrap">
                {cancelada ? (
                  <s>{formatarMoeda(venda.total)}</s>
                ) : (
                  formatarMoeda(venda.total)
                )}
              </td>
              <td>
                <SeloStatusVenda status={venda.status} />
              </td>
              <td className="text-end">
                <Link
                  to={`/vendas/${venda.id}`}
                  className="btn btn-outline-dark btn-sm"
                  aria-label={`Abrir ${descricao}`}
                >
                  Abrir
                </Link>
              </td>
            </tr>
          )
        })}
      </tbody>
    </Table>
  )
}

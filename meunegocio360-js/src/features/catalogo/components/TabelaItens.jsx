import Table from 'react-bootstrap/Table'
import { formatarMoeda } from '../../../shared/lib/moeda.js'
import { AcoesDoRegistro } from '../../../shared/ui/AcoesDoRegistro.jsx'
import { StatusBadge } from '../../../shared/ui/StatusBadge.jsx'
import { SeloTipo } from './SeloTipo.jsx'

/**
 * Tabela do catálogo (RF-FE-005, "Telas e rotas"): código, nome, selo de tipo,
 * categoria ("—" sem categoria), unidade, preço em R$, situação e ações. Sem
 * estoque mínimo (RN-07). Cabeçalhos com `scope` e legenda (RNF-060); rola
 * dentro do próprio contêiner em telas pequenas (RNF-061).
 */
export function TabelaItens({
  textos,
  registros,
  total,
  ocupado,
  reativandoId,
  aoInativar,
  aoReativar,
  aoExcluir,
}) {
  return (
    <Table responsive hover className="align-middle mb-0">
      <caption className="caption-top">{textos.totalNaLista(total)}</caption>
      <thead>
        <tr>
          <th scope="col">Código</th>
          <th scope="col">Nome</th>
          <th scope="col">Tipo</th>
          <th scope="col">Categoria</th>
          <th scope="col">Unidade</th>
          <th scope="col" className="text-end">
            Preço
          </th>
          <th scope="col">Situação</th>
          <th scope="col">
            <span className="visually-hidden">Ações</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {registros.map((item) => (
          <tr key={item.id}>
            <td className="text-nowrap">{item.codigo || '—'}</td>
            <th scope="row" className="fw-semibold">
              {item.nome}
            </th>
            <td>
              <SeloTipo tipo={item.tipo} />
            </td>
            <td>{item.categoria?.nome ?? '—'}</td>
            <td>{item.unidade}</td>
            <td className="text-end text-nowrap">
              {formatarMoeda(item.preco)}
            </td>
            <td>
              <StatusBadge ativo={item.ativo} />
            </td>
            <td>
              <AcoesDoRegistro
                textos={textos}
                registro={item}
                ocupado={ocupado}
                reativandoId={reativandoId}
                aoInativar={aoInativar}
                aoReativar={aoReativar}
                aoExcluir={aoExcluir}
              />
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  )
}

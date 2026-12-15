import Button from 'react-bootstrap/Button'
import Table from 'react-bootstrap/Table'
import { AcoesDoRegistro } from '../../../shared/ui/AcoesDoRegistro.jsx'
import { StatusBadge } from '../../../shared/ui/StatusBadge.jsx'

/**
 * Tabela das categorias (RF-FE-005, gestão mínima de categorias): nome,
 * situação e ações. "Renomear" abre o modal no lugar da página de edição.
 */
export function TabelaCategorias({
  textos,
  registros,
  total,
  ocupado,
  reativandoId,
  aoInativar,
  aoReativar,
  aoExcluir,
  aoRenomear,
}) {
  return (
    <Table responsive hover className="align-middle mb-0">
      <caption className="caption-top">{textos.totalNaLista(total)}</caption>
      <thead>
        <tr>
          <th scope="col">Nome</th>
          <th scope="col">Situação</th>
          <th scope="col">
            <span className="visually-hidden">Ações</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {registros.map((categoria) => (
          <tr key={categoria.id}>
            <th scope="row" className="fw-semibold">
              {categoria.nome}
            </th>
            <td>
              <StatusBadge ativo={categoria.ativo} />
            </td>
            <td>
              <AcoesDoRegistro
                textos={textos}
                registro={categoria}
                ocupado={ocupado}
                reativandoId={reativandoId}
                aoInativar={aoInativar}
                aoReativar={aoReativar}
                aoExcluir={aoExcluir}
                acaoEditar={
                  <Button
                    type="button"
                    variant="outline-dark"
                    onClick={() => aoRenomear(categoria)}
                    disabled={ocupado}
                    aria-label={`Renomear ${categoria.nome}`}
                  >
                    Renomear
                  </Button>
                }
              />
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  )
}

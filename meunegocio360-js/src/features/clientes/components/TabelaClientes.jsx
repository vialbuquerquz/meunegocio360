import Button from 'react-bootstrap/Button'
import Table from 'react-bootstrap/Table'
import { Link } from 'react-router'
import {
  formatarDocumento,
  formatarTelefone,
} from '../../../shared/lib/documentos.js'
import { StatusBadge } from '../../../shared/ui/StatusBadge.jsx'

/**
 * Tabela de clientes (RF-FE-003, "Telas e rotas"). Cabeçalhos com `scope` e
 * legenda (RNF-060); em telas pequenas, rola dentro do próprio contêiner, sem
 * rolagem horizontal da página (RNF-061).
 */
export function TabelaClientes({
  clientes,
  totalDeClientes,
  ocupado,
  reativandoId,
  aoInativar,
  aoReativar,
  aoExcluir,
}) {
  return (
    <Table responsive hover className="align-middle mb-0">
      <caption className="caption-top">
        {totalDeClientes === 1
          ? '1 cliente encontrado'
          : `${totalDeClientes} clientes encontrados`}
      </caption>
      <thead>
        <tr>
          <th scope="col">Nome</th>
          <th scope="col">Documento</th>
          <th scope="col">Telefone</th>
          <th scope="col">E-mail</th>
          <th scope="col">Situação</th>
          <th scope="col">
            <span className="visually-hidden">Ações</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {clientes.map((cliente) => (
          <tr key={cliente.id}>
            <th scope="row" className="fw-semibold">
              {cliente.nome}
            </th>
            <td className="text-nowrap">
              {formatarDocumento(cliente.documento, cliente.tipoPessoa)}
            </td>
            <td className="text-nowrap">
              {cliente.telefone ? formatarTelefone(cliente.telefone) : '—'}
            </td>
            <td>{cliente.email || '—'}</td>
            <td>
              <StatusBadge ativo={cliente.ativo} />
            </td>
            <td>
              <div className="d-flex gap-2 justify-content-end">
                <Link
                  to={`/clientes/${cliente.id}`}
                  className="btn btn-outline-dark"
                  aria-label={`Editar ${cliente.nome}`}
                >
                  Editar
                </Link>
                {cliente.ativo ? (
                  <Button
                    type="button"
                    variant="outline-dark"
                    onClick={() => aoInativar(cliente)}
                    disabled={ocupado}
                    aria-label={`Inativar ${cliente.nome}`}
                  >
                    Inativar
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline-dark"
                    onClick={() => aoReativar(cliente)}
                    disabled={ocupado}
                    aria-label={`Reativar ${cliente.nome}`}
                  >
                    {reativandoId === cliente.id ? 'Reativando…' : 'Reativar'}
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline-danger"
                  onClick={() => aoExcluir(cliente)}
                  disabled={ocupado}
                  aria-label={`Excluir ${cliente.nome}`}
                >
                  Excluir
                </Button>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  )
}

import Button from 'react-bootstrap/Button'
import Table from 'react-bootstrap/Table'
import { Link } from 'react-router'
import { formatarDocumento, formatarTelefone } from '../lib/documentos.js'
import { StatusBadge } from './StatusBadge.jsx'

/**
 * Tabela de pessoas (clientes, fornecedores; RF-FE-003 e RF-FE-004, "Telas e
 * rotas"). Cabeçalhos com `scope` e legenda (RNF-060); em telas pequenas, rola
 * dentro do próprio contêiner, sem rolagem horizontal da página (RNF-061).
 */
export function TabelaPessoas({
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
        {registros.map((registro) => (
          <tr key={registro.id}>
            <th scope="row" className="fw-semibold">
              {registro.nome}
            </th>
            <td className="text-nowrap">
              {formatarDocumento(registro.documento, registro.tipoPessoa)}
            </td>
            <td className="text-nowrap">
              {registro.telefone ? formatarTelefone(registro.telefone) : '—'}
            </td>
            <td>{registro.email || '—'}</td>
            <td>
              <StatusBadge ativo={registro.ativo} />
            </td>
            <td>
              <div className="d-flex gap-2 justify-content-end">
                <Link
                  to={`${textos.rota}/${registro.id}`}
                  className="btn btn-outline-dark"
                  aria-label={`Editar ${registro.nome}`}
                >
                  Editar
                </Link>
                {registro.ativo ? (
                  <Button
                    type="button"
                    variant="outline-dark"
                    onClick={() => aoInativar(registro)}
                    disabled={ocupado}
                    aria-label={`Inativar ${registro.nome}`}
                  >
                    Inativar
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="outline-dark"
                    onClick={() => aoReativar(registro)}
                    disabled={ocupado}
                    aria-label={`Reativar ${registro.nome}`}
                  >
                    {reativandoId === registro.id ? 'Reativando…' : 'Reativar'}
                  </Button>
                )}
                <Button
                  type="button"
                  variant="outline-danger"
                  onClick={() => aoExcluir(registro)}
                  disabled={ocupado}
                  aria-label={`Excluir ${registro.nome}`}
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

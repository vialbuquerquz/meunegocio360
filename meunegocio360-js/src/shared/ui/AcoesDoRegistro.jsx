import Button from 'react-bootstrap/Button'
import { Link } from 'react-router'

/**
 * Ações da linha de uma tabela de cadastro: Editar, Inativar ou Reativar e
 * Excluir, com nome acessível que identifica o registro (RNF-060). Comum às
 * tabelas de pessoas, itens do catálogo e categorias.
 *
 * @param {object} props
 * @param {object} props.textos  textos do cadastro (rota da edição)
 * @param {{id: string, nome: string, ativo: boolean}} props.registro
 * @param {boolean} props.ocupado  uma ação está em andamento
 * @param {string|null} props.reativandoId
 * @param {(registro: object) => void} props.aoInativar
 * @param {(registro: object) => void} props.aoReativar
 * @param {(registro: object) => void} props.aoExcluir
 * @param {import('react').ReactNode} [props.acaoEditar]  substitui o link
 *   "Editar" (ex.: "Renomear" das categorias, que abre um modal)
 */
export function AcoesDoRegistro({
  textos,
  registro,
  ocupado,
  reativandoId,
  aoInativar,
  aoReativar,
  aoExcluir,
  acaoEditar,
}) {
  return (
    <div className="d-flex gap-2 justify-content-end">
      {acaoEditar ?? (
        <Link
          to={`${textos.rota}/${registro.id}`}
          className="btn btn-outline-dark"
          aria-label={`Editar ${registro.nome}`}
        >
          Editar
        </Link>
      )}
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
  )
}

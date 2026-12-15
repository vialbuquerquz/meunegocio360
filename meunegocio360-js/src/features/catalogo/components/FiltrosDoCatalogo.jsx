import Form from 'react-bootstrap/Form'
import { useCategoriasAtivas } from '../hooks/useCategoriasAtivas.js'
import { TIPO_ITEM } from '../tipos.js'

/**
 * Campos Tipo e Categoria da barra de busca do catálogo (RF-FE-005, "Telas e
 * rotas"): Tipo com Todos, Produtos e Serviços; Categoria com "Sem filtro" e as
 * categorias ativas.
 */
export function FiltrosDoCatalogo({ filtros, definir }) {
  const categorias = useCategoriasAtivas()
  const ativas = categorias.data ?? []
  // Categoria da URL que não está entre as ativas (ex.: inativada depois).
  const categoriaForaDaLista =
    filtros.categoriaId !== '' &&
    categorias.isSuccess &&
    !ativas.some((categoria) => categoria.id === filtros.categoriaId)

  return (
    <>
      <Form.Group className="col-sm-6 col-lg-2" controlId="catalogo-tipo">
        <Form.Label>Tipo</Form.Label>
        <Form.Select
          value={filtros.tipo}
          onChange={(evento) => definir({ tipo: evento.target.value })}
        >
          <option value="">Todos</option>
          <option value={TIPO_ITEM.PRODUTO}>Produtos</option>
          <option value={TIPO_ITEM.SERVICO}>Serviços</option>
        </Form.Select>
      </Form.Group>
      <Form.Group className="col-sm-6 col-lg-3" controlId="catalogo-categoria">
        <Form.Label>Categoria</Form.Label>
        <Form.Select
          value={filtros.categoriaId}
          onChange={(evento) => definir({ categoriaId: evento.target.value })}
          aria-describedby={
            categorias.isError ? 'catalogo-categoria-erro' : undefined
          }
        >
          <option value="">Sem filtro</option>
          {ativas.map((categoria) => (
            <option key={categoria.id} value={categoria.id}>
              {categoria.nome}
            </option>
          ))}
          {(categoriaForaDaLista || categorias.isPending) &&
            filtros.categoriaId !== '' && (
              <option value={filtros.categoriaId}>
                {categorias.isPending
                  ? 'Carregando categorias…'
                  : 'Categoria inativa ou excluída'}
              </option>
            )}
        </Form.Select>
        {categorias.isError && (
          <Form.Text id="catalogo-categoria-erro" className="d-block">
            Não foi possível carregar as categorias.
          </Form.Text>
        )}
      </Form.Group>
    </>
  )
}

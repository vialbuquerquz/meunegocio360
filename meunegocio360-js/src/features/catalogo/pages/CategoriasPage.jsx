import { useState } from 'react'
import Button from 'react-bootstrap/Button'
import { Link, useLocation, useNavigate } from 'react-router'
import { ListaDeCadastro } from '../../../shared/ui/ListaDeCadastro.jsx'
import { CADASTRO_CATEGORIAS } from '../cadastro.js'
import { ModalCategoria } from '../components/ModalCategoria.jsx'
import { TabelaCategorias } from '../components/TabelaCategorias.jsx'

/**
 * Gestão mínima de categorias, rota /catalogo/categorias (RF-FE-005, "Telas e
 * rotas"): lista com busca e situação, "Nova categoria" e "Renomear" em modal,
 * inativar/reativar e excluir. Na exclusão de categoria com itens
 * (422 CATEGORY_IN_USE), o modal oferece "Inativar categoria".
 */
export default function CategoriasPage() {
  const navigate = useNavigate()
  const location = useLocation()
  // { categoria: null } cria; { categoria } renomeia; null fecha.
  const [modal, setModal] = useState(null)

  function aoSalvar(mensagem) {
    setModal(null)
    // Mesma URL (filtros mantidos), com a mensagem exibida pelo layout.
    navigate(
      { pathname: location.pathname, search: location.search },
      { replace: true, state: { mensagemSucesso: mensagem } },
    )
  }

  const botaoNovo = (
    <Button
      type="button"
      variant="primary"
      onClick={() => setModal({ categoria: null })}
    >
      {CADASTRO_CATEGORIAS.textos.botaoNovo}
    </Button>
  )

  return (
    <>
      <ListaDeCadastro
        cadastro={CADASTRO_CATEGORIAS}
        Tabela={TabelaCategorias}
        rotuloBusca="Buscar por nome"
        botaoNovo={botaoNovo}
        acoesDoCabecalho={
          <Link to="/catalogo" className="btn btn-outline-dark">
            {CADASTRO_CATEGORIAS.textos.voltar}
          </Link>
        }
        propsDaTabela={{
          aoRenomear: (categoria) => setModal({ categoria }),
        }}
      />
      {modal && (
        <ModalCategoria
          key={modal.categoria?.id ?? 'nova'}
          categoria={modal.categoria}
          aoFechar={() => setModal(null)}
          aoSalvar={aoSalvar}
        />
      )}
    </>
  )
}

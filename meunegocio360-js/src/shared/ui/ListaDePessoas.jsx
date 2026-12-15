import { ListaDeCadastro } from './ListaDeCadastro.jsx'
import { TabelaPessoas } from './TabelaPessoas.jsx'

/**
 * Lista de um cadastro de pessoas, ex.: /clientes e /fornecedores (RF-FE-003 e
 * RF-FE-004, "Telas e rotas"), sobre a lista genérica de cadastro.
 *
 * @param {{cadastro: {textos: object, hooks: object}}} props
 */
export function ListaDePessoas({ cadastro }) {
  return (
    <ListaDeCadastro
      cadastro={cadastro}
      Tabela={TabelaPessoas}
      rotuloBusca="Buscar por nome ou documento"
    />
  )
}

import { formatarMoeda } from '../../../shared/lib/moeda.js'
import { Combobox } from '../../../shared/ui/Combobox.jsx'
import { CADASTRO_ITENS } from '../cadastro.js'
import { ROTULO_DO_TIPO } from '../tipos.js'

const paraValor = (item) => ({
  id: item.id,
  nome: item.nome,
  codigo: item.codigo,
  tipo: item.tipo,
  unidade: item.unidade,
  preco: item.preco,
})

const textoDoValor = (valor) => valor?.nome ?? ''

function OpcaoDeItem({ item }) {
  const detalhes = [
    item.codigo,
    ROTULO_DO_TIPO[item.tipo],
    formatarMoeda(item.preco),
  ].filter(Boolean)
  return (
    <>
      <span className="d-block fw-semibold text-wrap">{item.nome}</span>
      <span className="small">{detalhes.join(' · ')}</span>
    </>
  )
}

/**
 * Seletor de item do catálogo para vendas, compras e estoque (RF-FE-005,
 * "Seletor ItemCatalogoSelect"): somente itens ATIVOS, pela mesma busca da
 * lista, com o mesmo padrão ARIA e de teclado do ClienteSelect (Combobox).
 * As sugestões mostram nome, código, tipo e preço.
 *
 * `tipo` é repassado à API: telas de controle de estoque DEVEM usar
 * `tipo="PRODUTO"`, para que um serviço nunca seja oferecido (RN-08).
 *
 * @param {object} props
 * @param {'PRODUTO'|'SERVICO'} [props.tipo]
 * @param {object|null} props.value
 * @param {(item: object|null) => void} props.onChange
 * @param {string} [props.label]  padrão: "Item"
 * @param {boolean} [props.invalid]
 * @param {boolean} [props.disabled]
 * @param {string} [props.mensagemDeErro]
 */
export function ItemCatalogoSelect({ tipo, label, ...props }) {
  const { textos, hooks } = CADASTRO_ITENS
  return (
    <Combobox
      label={label ?? textos.rotuloSeletor}
      useSugestoes={hooks.useSugestoes}
      filtrosDasSugestoes={tipo ? { tipo } : undefined}
      paraValor={paraValor}
      textoDoValor={textoDoValor}
      renderizarOpcao={(item) => <OpcaoDeItem item={item} />}
      textoSemResultado={textos.seletorSemResultado}
      textoDoTotal={textos.totalNoSeletor}
      placeholder="Digite o nome ou o código"
      {...props}
    />
  )
}

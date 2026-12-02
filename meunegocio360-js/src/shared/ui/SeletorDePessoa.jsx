import { formatarDocumento } from '../lib/documentos.js'
import { Combobox } from './Combobox.jsx'

const paraValor = (pessoa) => ({
  id: pessoa.id,
  nome: pessoa.nome,
  documento: pessoa.documento,
})

const textoDoValor = (valor) => valor?.nome ?? ''

function OpcaoDePessoa({ pessoa }) {
  return (
    <>
      <span className="d-block fw-semibold text-wrap">{pessoa.nome}</span>
      <span className="small">
        {formatarDocumento(pessoa.documento, pessoa.tipoPessoa)}
      </span>
    </>
  )
}

/**
 * Seletor de pessoa (cliente ou fornecedor) por nome ou documento, somente
 * ATIVOS, pela mesma busca da lista (RF-FE-003 e RF-FE-004, "Seletor"). Base
 * do ClienteSelect e do FornecedorSelect, sobre o Combobox genérico.
 *
 * @param {object} props
 * @param {{textos: object, hooks: object}} props.cadastro
 * @param {{id: string, nome: string, documento: string}|null} props.value
 * @param {(valor: {id: string, nome: string, documento: string}|null) => void} props.onChange
 * @param {string} [props.label]  padrão: o nome do recurso ("Cliente", "Fornecedor")
 * @param {boolean} [props.invalid]
 * @param {boolean} [props.disabled]
 * @param {string} [props.mensagemDeErro]
 */
export function SeletorDePessoa({ cadastro, label, ...props }) {
  const { textos, hooks } = cadastro
  return (
    <Combobox
      label={label ?? textos.rotuloSeletor}
      useSugestoes={hooks.useSugestoes}
      paraValor={paraValor}
      textoDoValor={textoDoValor}
      renderizarOpcao={(pessoa) => <OpcaoDePessoa pessoa={pessoa} />}
      textoSemResultado={textos.seletorSemResultado}
      textoDoTotal={textos.totalNoSeletor}
      placeholder="Digite o nome ou o documento"
      {...props}
    />
  )
}

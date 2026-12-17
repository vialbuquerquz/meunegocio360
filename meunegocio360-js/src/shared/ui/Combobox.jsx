import { useId, useState } from 'react'
import Button from 'react-bootstrap/Button'
import Form from 'react-bootstrap/Form'
import { useDebounce } from '../lib/useDebounce.js'

const MINIMO_DE_CARACTERES = 2

/**
 * Combobox genérico com busca no servidor (RF-FE-003, "Seletor ClienteSelect";
 * RF-FE-004, "Seletor FornecedorSelect"). Padrão ARIA de combobox: o campo tem
 * role="combobox" e a lista, role="listbox". Busca com debounce de 400 ms a
 * partir de 2 caracteres. Os seletores de cada feature só dizem o que buscar e
 * como exibir; o comportamento e a acessibilidade ficam aqui, sem cópias.
 *
 * Teclado: setas navegam, Enter seleciona, Esc fecha, Tab sai do campo.
 *
 * @param {object} props
 * @param {object|null} props.value  valor selecionado
 * @param {(valor: object|null) => void} props.onChange
 * @param {string} props.label
 * @param {(termo: string, habilitado: boolean, filtros?: object) => import('@tanstack/react-query').UseQueryResult<object[]>} props.useSugestoes
 *   hook de busca (referência estável), cujo `data` é a lista de opções
 * @param {object} [props.filtrosDasSugestoes]  filtros fixos repassados à
 *   busca (ex.: `{ tipo: 'PRODUTO' }` no ItemCatalogoSelect, RF-FE-005)
 * @param {(opcao: object) => object} props.paraValor  opção → valor guardado
 * @param {(valor: object|null) => string} props.textoDoValor  texto do campo
 * @param {(opcao: object) => import('react').ReactNode} props.renderizarOpcao
 * @param {string} props.textoSemResultado  ex.: "Nenhum cliente encontrado"
 * @param {(total: number) => string} props.textoDoTotal
 * @param {string} [props.placeholder]
 * @param {boolean} [props.invalid]
 * @param {boolean} [props.disabled]
 * @param {string} [props.mensagemDeErro]  exibida quando `invalid`
 * @param {import('react').Ref<HTMLInputElement>} [props.ref]  referência do
 *   campo, para o formulário levar o foco a ele quando inválido (RNF-FE-22)
 * @param {() => void} [props.onBlur]  chamado ao sair do campo
 */
export function Combobox({
  value,
  onChange,
  label,
  useSugestoes,
  filtrosDasSugestoes,
  paraValor,
  textoDoValor,
  renderizarOpcao,
  textoSemResultado,
  textoDoTotal,
  placeholder,
  invalid = false,
  disabled = false,
  mensagemDeErro,
  ref,
  onBlur,
}) {
  const id = useId()
  const idLista = `${id}-lista`
  const idStatus = `${id}-status`
  const idErro = `${id}-erro`

  const [texto, setTexto] = useState(textoDoValor(value))
  const [valorAnterior, setValorAnterior] = useState(value)
  const [aberto, setAberto] = useState(false)
  const [destacado, setDestacado] = useState(-1)

  // O valor mudou por fora (ex.: o formulário foi limpo): sincroniza o texto.
  if (value !== valorAnterior) {
    setValorAnterior(value)
    setTexto(textoDoValor(value))
  }

  const digitado = texto.trim()
  const termo = useDebounce(digitado)
  const buscar = aberto && termo.length >= MINIMO_DE_CARACTERES
  const consulta = useSugestoes(termo, buscar, filtrosDasSugestoes)
  const aguardandoDebounce =
    aberto && digitado.length >= MINIMO_DE_CARACTERES && digitado !== termo
  const opcoes =
    buscar && !aguardandoDebounce && consulta.isSuccess ? consulta.data : []
  const listaVisivel = aberto && opcoes.length > 0

  let status = ''
  if (aberto && digitado.length > 0 && digitado.length < MINIMO_DE_CARACTERES) {
    status = `Digite ao menos ${MINIMO_DE_CARACTERES} caracteres.`
  } else if (aguardandoDebounce || (buscar && consulta.isFetching)) {
    status = 'Buscando…'
  } else if (buscar && consulta.isError) {
    status = 'Erro ao buscar.'
  } else if (buscar && consulta.isSuccess) {
    status =
      opcoes.length === 0 ? textoSemResultado : textoDoTotal(opcoes.length)
  }

  function selecionar(opcao) {
    const selecionado = paraValor(opcao)
    setTexto(textoDoValor(selecionado))
    setValorAnterior(selecionado)
    setAberto(false)
    setDestacado(-1)
    onChange(selecionado)
  }

  function aoDigitar(evento) {
    setTexto(evento.target.value)
    setAberto(true)
    setDestacado(-1)
    if (value) {
      // Editar o texto desfaz a seleção anterior, mantendo o que foi digitado.
      setValorAnterior(null)
      onChange(null)
    }
  }

  function aoTeclar(evento) {
    switch (evento.key) {
      case 'ArrowDown':
        evento.preventDefault()
        setAberto(true)
        if (opcoes.length > 0) {
          setDestacado((i) => (i + 1) % opcoes.length)
        }
        break
      case 'ArrowUp':
        evento.preventDefault()
        if (opcoes.length > 0) {
          setDestacado((i) => (i <= 0 ? opcoes.length - 1 : i - 1))
        }
        break
      case 'Enter':
        // Com a busca aberta, Enter nunca envia o formulário em volta.
        if (aberto && digitado.length > 0) evento.preventDefault()
        if (listaVisivel && destacado >= 0) selecionar(opcoes[destacado])
        break
      case 'Escape':
        if (aberto) {
          evento.preventDefault()
          setAberto(false)
          setDestacado(-1)
        }
        break
      case 'Tab':
        setAberto(false)
        break
      default:
    }
  }

  const descricao = [idStatus, invalid && mensagemDeErro && idErro]
    .filter(Boolean)
    .join(' ')

  return (
    <Form.Group className="mb-3 position-relative" controlId={id}>
      <Form.Label>{label}</Form.Label>
      <Form.Control
        type="text"
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={listaVisivel}
        aria-controls={idLista}
        aria-activedescendant={
          listaVisivel && destacado >= 0 ? `${idLista}-${destacado}` : undefined
        }
        aria-describedby={descricao}
        aria-invalid={invalid}
        isInvalid={invalid}
        disabled={disabled}
        placeholder={placeholder}
        value={texto}
        onChange={aoDigitar}
        onKeyDown={aoTeclar}
        onFocus={() => setAberto(true)}
        onBlur={() => {
          setAberto(false)
          setDestacado(-1)
          onBlur?.()
        }}
        ref={ref}
      />

      <ul
        id={idLista}
        role="listbox"
        aria-label={`Sugestões de ${label.toLowerCase()}`}
        className={`dropdown-menu w-100 mt-1 ${listaVisivel ? 'show' : ''}`}
      >
        {listaVisivel &&
          opcoes.map((opcao, indice) => (
            <li
              key={paraValor(opcao).id}
              id={`${idLista}-${indice}`}
              role="option"
              aria-selected={indice === destacado}
              className={`dropdown-item mn-opcao ${indice === destacado ? 'active' : ''}`}
              // Mantém o foco no campo ao clicar (o blur fecharia a lista antes do clique).
              onMouseDown={(evento) => evento.preventDefault()}
              onClick={() => selecionar(opcao)}
              onMouseEnter={() => setDestacado(indice)}
            >
              {renderizarOpcao(opcao)}
            </li>
          ))}
      </ul>

      <div
        id={idStatus}
        aria-live="polite"
        className="form-text d-flex align-items-center gap-2"
      >
        {status}
        {buscar && consulta.isError && !consulta.isFetching && (
          <Button
            type="button"
            variant="link"
            className="p-0 align-baseline"
            onMouseDown={(evento) => evento.preventDefault()}
            onClick={() => consulta.refetch()}
          >
            Tentar novamente
          </Button>
        )}
      </div>

      {invalid && mensagemDeErro && (
        <div id={idErro} role="alert" className="invalid-feedback d-block">
          {mensagemDeErro}
        </div>
      )}
    </Form.Group>
  )
}

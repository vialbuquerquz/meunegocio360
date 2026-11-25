import { useId, useState } from 'react'
import Button from 'react-bootstrap/Button'
import Form from 'react-bootstrap/Form'
import { formatarDocumento } from '../../../shared/lib/documentos.js'
import { useDebounce } from '../../../shared/lib/useDebounce.js'
import { SITUACAO } from '../../../shared/lib/useUrlFilters.js'
import { useBuscaClientes } from '../hooks/useBuscaClientes.js'

const MINIMO_DE_CARACTERES = 2
const MAXIMO_DE_SUGESTOES = 10

/**
 * Seletor de cliente para qualquer tela que referencie um cliente (RF-FE-003,
 * "Seletor ClienteSelect"). Padrão ARIA de combobox: o campo tem
 * role="combobox" e a lista, role="listbox". Busca por nome ou documento com
 * debounce de 400 ms a partir de 2 caracteres, somente clientes ATIVOS, usando a
 * mesma busca da lista (useBuscaClientes).
 *
 * Teclado: setas navegam, Enter seleciona, Esc fecha, Tab sai do campo.
 *
 * @param {object} props
 * @param {{id: string, nome: string, documento: string}|null} props.value
 * @param {(cliente: {id: string, nome: string, documento: string}|null) => void} props.onChange
 * @param {string} [props.label="Cliente"]
 * @param {boolean} [props.invalid]
 * @param {boolean} [props.disabled]
 * @param {string} [props.mensagemDeErro]  exibida quando `invalid`
 */
export function ClienteSelect({
  value,
  onChange,
  label = 'Cliente',
  invalid = false,
  disabled = false,
  mensagemDeErro,
}) {
  const id = useId()
  const idLista = `${id}-lista`
  const idStatus = `${id}-status`
  const idErro = `${id}-erro`

  const [texto, setTexto] = useState(value?.nome ?? '')
  const [valorAnterior, setValorAnterior] = useState(value)
  const [aberto, setAberto] = useState(false)
  const [destacado, setDestacado] = useState(-1)

  // O valor mudou por fora (ex.: o formulário foi limpo): sincroniza o texto.
  if (value !== valorAnterior) {
    setValorAnterior(value)
    setTexto(value?.nome ?? '')
  }

  const digitado = texto.trim()
  const termo = useDebounce(digitado)
  const buscar = aberto && termo.length >= MINIMO_DE_CARACTERES
  const consulta = useBuscaClientes(
    { q: termo, situacao: SITUACAO.ATIVO, page: 0, size: MAXIMO_DE_SUGESTOES },
    { enabled: buscar },
  )
  const aguardandoDebounce =
    aberto && digitado.length >= MINIMO_DE_CARACTERES && digitado !== termo
  const opcoes =
    buscar && !aguardandoDebounce && consulta.isSuccess
      ? consulta.data.content
      : []
  const listaVisivel = aberto && opcoes.length > 0

  let status = ''
  if (aberto && digitado.length > 0 && digitado.length < MINIMO_DE_CARACTERES) {
    status = `Digite ao menos ${MINIMO_DE_CARACTERES} caracteres.`
  } else if (aguardandoDebounce || (buscar && consulta.isFetching)) {
    status = 'Buscando…'
  } else if (buscar && consulta.isError) {
    status = 'Erro ao buscar.'
  } else if (buscar && consulta.isSuccess) {
    const total = opcoes.length
    status =
      total === 0
        ? 'Nenhum cliente encontrado'
        : `${total} ${total === 1 ? 'cliente encontrado' : 'clientes encontrados'}. Use as setas para escolher.`
  }

  function selecionar(cliente) {
    const selecionado = {
      id: cliente.id,
      nome: cliente.nome,
      documento: cliente.documento,
    }
    setTexto(cliente.nome)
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
        if (listaVisivel && destacado >= 0) {
          evento.preventDefault()
          selecionar(opcoes[destacado])
        }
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
        placeholder="Digite o nome ou o documento"
        value={texto}
        onChange={aoDigitar}
        onKeyDown={aoTeclar}
        onFocus={() => setAberto(true)}
        onBlur={() => {
          setAberto(false)
          setDestacado(-1)
        }}
      />

      <ul
        id={idLista}
        role="listbox"
        aria-label={`Sugestões de ${label.toLowerCase()}`}
        className={`dropdown-menu w-100 mt-1 ${listaVisivel ? 'show' : ''}`}
      >
        {listaVisivel &&
          opcoes.map((cliente, indice) => (
            <li
              key={cliente.id}
              id={`${idLista}-${indice}`}
              role="option"
              aria-selected={indice === destacado}
              className={`dropdown-item mn-opcao ${indice === destacado ? 'active' : ''}`}
              // Mantém o foco no campo ao clicar (o blur fecharia a lista antes do clique).
              onMouseDown={(evento) => evento.preventDefault()}
              onClick={() => selecionar(cliente)}
              onMouseEnter={() => setDestacado(indice)}
            >
              <span className="d-block fw-semibold text-wrap">
                {cliente.nome}
              </span>
              <span className="small">
                {formatarDocumento(cliente.documento, cliente.tipoPessoa)}
              </span>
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

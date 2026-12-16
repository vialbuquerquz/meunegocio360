import { useEffect, useRef, useState } from 'react'
import Form from 'react-bootstrap/Form'
import { ATRASO_DA_BUSCA_MS } from '../lib/useDebounce.js'
import { SITUACAO } from '../lib/useUrlFilters.js'

const OPCOES_SITUACAO = [
  { valor: SITUACAO.ATIVO, rotulo: 'Ativos' },
  { valor: SITUACAO.INATIVO, rotulo: 'Inativos' },
  { valor: SITUACAO.TODOS, rotulo: 'Todos' },
]

/**
 * Barra de busca e filtro das listagens (RNF-FE-27): a busca é aplicada 400 ms
 * depois da última tecla (ou na hora, com Enter) e a situação, ao escolher.
 * Os valores vêm da URL (useUrlFilters); limpar os filtros fora daqui também
 * limpa o campo.
 *
 * @param {object} props
 * @param {string} props.id  prefixo dos ids dos campos
 * @param {string} props.rotuloBusca  ex.: "Buscar por nome ou documento"
 * @param {string} props.q
 * @param {string} [props.situacao]
 * @param {(q: string) => void} props.aoBuscar
 * @param {(situacao: string) => void} [props.aoMudarSituacao]  sem ele, o
 *   filtro Situação não aparece (ex.: vendas filtram por status, RF-FE-007)
 * @param {boolean} [props.alinharPeloTopo]  alinha as colunas pelo topo, para
 *   filtros com conteúdo abaixo do campo (ex.: o seletor de cliente da lista
 *   de vendas, com a linha de status e "Limpar"); o padrão alinha pela base
 * @param {import('react').ReactNode} [props.children]  filtros extras da
 *   listagem (ex.: Tipo e Categoria do catálogo, RF-FE-005), cada um em uma
 *   coluna da grade (`col-sm-6 col-lg-…`)
 */
export function ListToolbar({
  id,
  rotuloBusca,
  q,
  situacao,
  aoBuscar,
  aoMudarSituacao,
  alinharPeloTopo = false,
  children,
}) {
  const comExtras = Boolean(children)
  const [texto, setTexto] = useState(q)
  const [qAnterior, setQAnterior] = useState(q)
  const temporizador = useRef(null)

  // A busca mudou fora do campo (ex.: "Limpar filtros", botão voltar): sincroniza.
  if (q !== qAnterior) {
    setQAnterior(q)
    if (q !== texto.trim()) setTexto(q)
  }

  useEffect(() => () => clearTimeout(temporizador.current), [])

  function aoDigitar(evento) {
    const valor = evento.target.value
    setTexto(valor)
    clearTimeout(temporizador.current)
    temporizador.current = setTimeout(
      () => aoBuscar(valor.trim()),
      ATRASO_DA_BUSCA_MS,
    )
  }

  function aoEnviar(evento) {
    evento.preventDefault()
    clearTimeout(temporizador.current)
    aoBuscar(texto.trim())
  }

  return (
    <Form
      role="search"
      onSubmit={aoEnviar}
      className={`row g-3 mb-3 ${alinharPeloTopo ? 'align-items-start' : 'align-items-end'}`}
    >
      <Form.Group
        className={comExtras ? 'col-12 col-lg' : 'col-md-8'}
        controlId={`${id}-busca`}
      >
        <Form.Label>{rotuloBusca}</Form.Label>
        <Form.Control
          type="search"
          value={texto}
          onChange={aoDigitar}
          autoComplete="off"
          maxLength={150}
        />
      </Form.Group>
      {children}
      {aoMudarSituacao && (
        <Form.Group
          className={comExtras ? 'col-sm-6 col-lg-2' : 'col-md-4'}
          controlId={`${id}-situacao`}
        >
          <Form.Label>Situação</Form.Label>
          <Form.Select
            value={situacao}
            onChange={(evento) => aoMudarSituacao(evento.target.value)}
          >
            {OPCOES_SITUACAO.map((opcao) => (
              <option key={opcao.valor} value={opcao.valor}>
                {opcao.rotulo}
              </option>
            ))}
          </Form.Select>
        </Form.Group>
      )}
    </Form>
  )
}

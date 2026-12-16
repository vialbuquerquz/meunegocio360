import Alert from 'react-bootstrap/Alert'
import Button from 'react-bootstrap/Button'
import Card from 'react-bootstrap/Card'
import Table from 'react-bootstrap/Table'
import { Link } from 'react-router'
import { useAuth } from '../../auth/index.js'
import { SeloTipo } from '../../catalogo/index.js'
import { useEmpresa } from '../../empresa/index.js'
import { ACCESS_PROFILES } from '../../../shared/lib/accessProfiles.js'
import {
  formatarData,
  formatarDataDoInstante,
  formatarDataHora,
} from '../../../shared/lib/datas.js'
import {
  formatarDocumento,
  TIPO_PESSOA,
} from '../../../shared/lib/documentos.js'
import {
  formatarMoeda,
  paraMascaraQuantidade,
} from '../../../shared/lib/moeda.js'
import { ErrorAlert } from '../../../shared/ui/ErrorAlert.jsx'
import { useCancelamentoDaVenda } from '../hooks/useCancelamentoDaVenda.js'
import { STATUS_VENDA } from '../status.js'
import { ModalCancelamento } from './ModalCancelamento.jsx'
import { SeloStatusVenda } from './SeloStatusVenda.jsx'

const MENSAGENS_DE_FALHA = {
  versao:
    'Esta venda foi alterada em outro acesso. Recarregue para ver a versão atual.',
  status: 'Esta venda mudou de situação e a operação não é mais possível.',
  permissao: 'Você não tem permissão para cancelar vendas.',
  invalido: 'Não foi possível cancelar a venda. Recarregue e tente novamente.',
}

/** O documento chega só com dígitos: 14 = CNPJ, senão CPF. */
const documentoFormatado = (documento) =>
  formatarDocumento(
    documento,
    documento.length === 14 ? TIPO_PESSOA.JURIDICA : TIPO_PESSOA.FISICA,
  )

function textoDoEvento(evento, fuso) {
  const quando = formatarDataHora(evento.ocorridoEm, fuso)
  if (evento.acao === 'VENDA_CONFIRMADA') {
    return `Confirmada por ${evento.usuario} em ${quando}`
  }
  if (evento.acao === 'VENDA_CANCELADA') {
    return `Cancelada por ${evento.usuario} em ${quando}: ${evento.detalhe}`
  }
  return `${evento.acao} por ${evento.usuario} em ${quando}`
}

function FalhaDoDetalhe({ falha, aoRecarregar, recarregando }) {
  if (!falha) return null
  if (falha === 'empresa') {
    return (
      <ErrorAlert>
        Cadastre ou ative a empresa para continuar.{' '}
        <Link to="/empresa">Ir para Empresa</Link>
      </ErrorAlert>
    )
  }
  return (
    <ErrorAlert
      acao={{
        rotulo: 'Recarregar dados',
        aoClicar: aoRecarregar,
        desabilitada: recarregando,
      }}
    >
      {MENSAGENS_DE_FALHA[falha]}
    </ErrorAlert>
  )
}

function ItensDaVenda({ venda }) {
  return (
    <Table responsive className="align-middle mb-0">
      <caption className="caption-top">Itens da venda</caption>
      <thead>
        <tr>
          <th scope="col">Item</th>
          <th scope="col" className="text-end">
            Quantidade
          </th>
          <th scope="col" className="text-end">
            Preço unitário
          </th>
          <th scope="col" className="text-end">
            Total
          </th>
        </tr>
      </thead>
      <tbody>
        {venda.itens.map((linha) => (
          <tr key={linha.id}>
            <th scope="row" className="fw-normal">
              <span className="d-block fw-semibold">{linha.nome}</span>
              <span className="small d-flex flex-wrap align-items-center gap-2">
                {linha.codigo && <span>{linha.codigo}</span>}
                <SeloTipo tipo={linha.tipo} />
              </span>
            </th>
            <td className="text-end text-nowrap">
              {paraMascaraQuantidade(linha.quantidade)} {linha.unidade}
            </td>
            <td className="text-end text-nowrap">
              {formatarMoeda(linha.precoUnitario)}
            </td>
            <td className="text-end text-nowrap">
              {formatarMoeda(linha.total)}
            </td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row" colSpan={3} className="text-end">
            Total da venda
          </th>
          <td className="text-end text-nowrap fw-semibold">
            {formatarMoeda(venda.total)}
          </td>
        </tr>
      </tfoot>
    </Table>
  )
}

function ContasDaVenda({ contas, comLink }) {
  if (contas.length === 0) {
    return <p className="mb-0">Nenhuma conta a receber foi gerada.</p>
  }
  return (
    <ul className="list-unstyled mb-0">
      {contas.map((conta) => {
        const texto = `Parcela ${conta.parcela} de ${conta.totalParcelas} · vencimento em ${formatarData(conta.vencimento)} · ${formatarMoeda(conta.valor)}`
        return (
          <li key={conta.id} className="py-1">
            {/* Só o ADMIN acessa o módulo de contas a receber (RF-FE-008). */}
            {comLink ? (
              <Link to={`/contas-receber/${conta.id}`}>{texto}</Link>
            ) : (
              texto
            )}
          </li>
        )
      })}
    </ul>
  )
}

/**
 * Venda confirmada ou cancelada em modo leitura (RF-FE-007, "Detalhe da venda
 * confirmada ou cancelada"): cabeçalho com número e status, cliente, itens,
 * total, contas a receber geradas, histórico no fuso da empresa e o
 * cancelamento com motivo (somente CONFIRMADA).
 *
 * @param {object} props
 * @param {object} props.venda
 * @param {() => Promise<unknown>} props.recarregar
 * @param {boolean} props.recarregando
 */
export function DetalheVenda({ venda, recarregar, recarregando }) {
  const { usuario } = useAuth()
  const { empresa } = useEmpresa()
  const fuso = empresa.fusoHorario
  const cancelamento = useCancelamentoDaVenda(venda)
  const cancelada = venda.status === STATUS_VENDA.CANCELADA

  return (
    <>
      <div className="d-flex flex-wrap align-items-center gap-3 mt-2 mb-3">
        <h1 className="mb-0">Venda nº {venda.numero}</h1>
        <SeloStatusVenda status={venda.status} />
      </div>

      {cancelada && (
        <Alert variant="warning" role="status" transition={false}>
          Venda cancelada em {formatarDataDoInstante(venda.canceladaEm, fuso)}{' '}
          por {venda.canceladaPor?.nome}. Motivo: {venda.motivoCancelamento}
        </Alert>
      )}

      <FalhaDoDetalhe
        falha={cancelamento.falha}
        recarregando={recarregando}
        aoRecarregar={async () => {
          await recarregar()
          cancelamento.limparFalha()
        }}
      />

      <Card className="shadow-sm mb-3">
        <Card.Body>
          <dl className="row mb-0">
            <dt className="col-sm-3">Cliente</dt>
            <dd className="col-sm-9">
              {venda.cliente.nome} (
              {documentoFormatado(venda.cliente.documento)})
            </dd>
            <dt className="col-sm-3">Data da venda</dt>
            <dd className="col-sm-9">{formatarData(venda.dataVenda)}</dd>
            <dt className="col-sm-3">Observação</dt>
            <dd className="col-sm-9 text-break">{venda.observacao || '—'}</dd>
          </dl>
        </Card.Body>
      </Card>

      <Card className="shadow-sm mb-3">
        <Card.Body>
          <ItensDaVenda venda={venda} />
        </Card.Body>
      </Card>

      <div className="row g-3 mb-3">
        <section className="col-lg-6" aria-labelledby="venda-contas-titulo">
          <Card className="shadow-sm h-100">
            <Card.Body>
              <h2 id="venda-contas-titulo" className="h5">
                Contas a receber geradas
              </h2>
              <ContasDaVenda
                contas={venda.contasReceber}
                comLink={usuario?.perfil === ACCESS_PROFILES.ADMIN}
              />
            </Card.Body>
          </Card>
        </section>
        <section className="col-lg-6" aria-labelledby="venda-historico-titulo">
          <Card className="shadow-sm h-100">
            <Card.Body>
              <h2 id="venda-historico-titulo" className="h5">
                Histórico
              </h2>
              <ol className="mb-0 ps-3">
                {venda.historico.map((evento) => (
                  <li key={`${evento.acao}-${evento.ocorridoEm}`}>
                    {textoDoEvento(evento, fuso)}
                  </li>
                ))}
              </ol>
            </Card.Body>
          </Card>
        </section>
      </div>

      {venda.status === STATUS_VENDA.CONFIRMADA && (
        <Button type="button" variant="danger" onClick={cancelamento.abrir}>
          Cancelar venda
        </Button>
      )}

      <ModalCancelamento
        aberto={cancelamento.aberto}
        erro={cancelamento.erroDoModal}
        cancelando={cancelamento.cancelando}
        aoConfirmar={cancelamento.confirmar}
        aoFechar={cancelamento.fechar}
      />
    </>
  )
}

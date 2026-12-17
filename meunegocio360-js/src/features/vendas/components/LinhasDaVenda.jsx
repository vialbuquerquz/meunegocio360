import { Controller, useWatch } from 'react-hook-form'
import Button from 'react-bootstrap/Button'
import Form from 'react-bootstrap/Form'
import { SeloTipo } from '../../catalogo/index.js'
import {
  centavosParaDecimal,
  formatarMoeda,
  mascararQuantidade,
} from '../../../shared/lib/moeda.js'
import { CampoMoeda } from '../../../shared/ui/CampoMoeda.jsx'
import { Campo } from '../../../shared/ui/PartesDoFormulario.jsx'
import { calcularTotais } from '../totais.js'

const emReais = (centavos) =>
  centavos === null ? '—' : formatarMoeda(centavosParaDecimal(centavos))

function Linha({ indice, campo, form, totalDaLinha, aoRemover }) {
  const {
    control,
    formState: { errors },
  } = form
  const erros = errors.itens?.[indice] ?? {}
  const { item } = campo
  const prefixo = `venda-linha-${campo.id}`
  // Rótulos visíveis e únicos por linha: "Quantidade de Mouse sem fio" (RNF-FE-21).
  const de = <span className="visually-hidden"> de {item.nome}</span>

  return (
    <li className={`card mb-2 ${erros.item ? 'border-danger' : ''}`}>
      <div className="card-body row g-2 align-items-start">
        <div className="col-12 col-lg-4">
          <p className="fw-semibold mb-1 text-break">{item.nome}</p>
          <p className="small mb-0 d-flex flex-wrap align-items-center gap-2">
            {item.codigo && <span>{item.codigo}</span>}
            <SeloTipo tipo={item.tipo} />
            <span>{item.unidade}</span>
          </p>
          {erros.item && (
            <div
              id={`${prefixo}-item-erro`}
              role="alert"
              className="invalid-feedback d-block"
            >
              {erros.item.message}
            </div>
          )}
        </div>
        <div className="col-6 col-lg-2">
          <Campo
            id={`${prefixo}-quantidade`}
            rotulo={<>Quantidade{de}</>}
            erro={erros.quantidade}
          >
            {(aria) => (
              <Controller
                name={`itens.${indice}.quantidade`}
                control={control}
                render={({ field }) => (
                  <Form.Control
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    {...aria}
                    {...field}
                    onChange={(evento) =>
                      field.onChange(mascararQuantidade(evento.target.value))
                    }
                  />
                )}
              />
            )}
          </Campo>
        </div>
        <div className="col-6 col-lg-3">
          <Campo
            id={`${prefixo}-preco`}
            rotulo={<>Preço unitário (R$){de}</>}
            erro={erros.preco}
          >
            {(aria) => (
              <Controller
                name={`itens.${indice}.preco`}
                control={control}
                render={({ field }) => <CampoMoeda {...aria} {...field} />}
              />
            )}
          </Campo>
        </div>
        <div className="col-6 col-lg-2">
          <p className="form-label mb-2">Total (R$){de}</p>
          <p className="fw-semibold mb-0 py-2 text-nowrap">
            {emReais(totalDaLinha)}
          </p>
        </div>
        <div className="col-6 col-lg-1 d-flex align-items-lg-end justify-content-end align-self-lg-center">
          <Button
            type="button"
            variant="outline-dark"
            onClick={aoRemover}
            aria-label={`Remover ${item.nome}`}
          >
            Remover
          </Button>
        </div>
      </div>
    </li>
  )
}

/**
 * Tabela editável de itens da venda (RF-FE-007, "Tabela de itens"): cada linha
 * é um cartão com rótulos visíveis acima dos campos, em coluna em 360 px e em
 * linha a partir de 992 px, sem rolagem horizontal da página. O total da venda
 * fica num bloco ao fim, anunciado por aria-live (prévia: depois de salvar,
 * vale o total devolvido pelo servidor).
 *
 * @param {object} props
 * @param {import('react-hook-form').UseFormReturn} props.form
 * @param {import('react-hook-form').UseFieldArrayReturn} props.linhas
 */
export function LinhasDaVenda({ form, linhas }) {
  const itens = useWatch({ control: form.control, name: 'itens' }) ?? []
  const totais = calcularTotais(itens)
  // Erro da lista: "sem itens" (setError) ou o máximo de 100 (Zod, em `root`).
  const erroDaLista =
    form.formState.errors.itens?.root ?? form.formState.errors.itens

  return (
    <section aria-labelledby="venda-itens-titulo" className="mb-3">
      <h2 id="venda-itens-titulo" className="h5">
        Itens
      </h2>
      {linhas.fields.length === 0 ? (
        <p className="text-body-secondary">
          Nenhum item adicionado. Escolha um produto ou serviço acima.
        </p>
      ) : (
        <ul className="list-unstyled mb-0">
          {linhas.fields.map((campo, indice) => (
            <Linha
              key={campo.id}
              indice={indice}
              campo={campo}
              form={form}
              totalDaLinha={totais.linhas[indice] ?? null}
              aoRemover={() => linhas.remove(indice)}
            />
          ))}
        </ul>
      )}
      {erroDaLista?.message && (
        <div
          id="venda-itens-erro"
          role="alert"
          className="invalid-feedback d-block"
        >
          {erroDaLista.message}
        </div>
      )}
      <p
        className="fs-5 fw-semibold text-end border-top pt-2 mt-2 mb-0"
        aria-live="polite"
      >
        Total da venda: {emReais(totais.total)}
      </p>
    </section>
  )
}

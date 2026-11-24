import {
  formatarCnpj,
  formatarTelefone,
} from '../../../shared/lib/documentos.js'
import { rotuloDoFuso } from '../fusos.js'

const NAO_INFORMADO = 'Não informado'

/** Dados da empresa em modo leitura, com CNPJ e telefone formatados (RNF-FE-28). */
export function DadosEmpresa({ empresa }) {
  const linhas = [
    ['Razão social', empresa.razaoSocial],
    ['Nome fantasia', empresa.nomeFantasia || NAO_INFORMADO],
    ['CNPJ', formatarCnpj(empresa.cnpj)],
    ['E-mail', empresa.email || NAO_INFORMADO],
    [
      'Telefone',
      empresa.telefone ? formatarTelefone(empresa.telefone) : NAO_INFORMADO,
    ],
    ['Fuso horário', rotuloDoFuso(empresa.fusoHorario)],
    ['Moeda', empresa.moeda],
    ['Situação', empresa.ativa ? 'Ativa' : 'Inativa'],
  ]

  return (
    <dl className="row mb-0">
      {linhas.map(([rotulo, valor]) => (
        <div key={rotulo} className="col-12 row mx-0 px-0">
          <dt className="col-sm-4">{rotulo}</dt>
          <dd className="col-sm-8 text-break">{valor}</dd>
        </div>
      ))}
    </dl>
  )
}

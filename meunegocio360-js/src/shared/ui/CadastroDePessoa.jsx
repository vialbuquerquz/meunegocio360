import Card from 'react-bootstrap/Card'
import { Link, useNavigate } from 'react-router'
import { useDocumentTitle } from '../lib/useDocumentTitle.js'
import { useFormularioPessoa } from '../lib/useFormularioPessoa.js'
import AcessoNegado from './AcessoNegado.jsx'
import { FormularioPessoa } from './FormularioPessoa.jsx'

/**
 * Tela de cadastro de pessoa, ex.: /clientes/novo e /fornecedores/novo
 * (RF-FE-003 e RF-FE-004, "Telas e rotas").
 *
 * @param {{cadastro: {textos: object, hooks: object}}} props
 */
export function CadastroDePessoa({ cadastro }) {
  const { textos, hooks } = cadastro
  useDocumentTitle(textos.tituloNovo)
  const navigate = useNavigate()
  const cadastrar = hooks.useCadastrar()
  const formulario = useFormularioPessoa({
    textos,
    registro: null,
    salvar: cadastrar.mutateAsync,
    aoSalvar: () =>
      navigate(textos.rota, {
        state: { mensagemSucesso: textos.cadastrado },
      }),
  })

  // 403: página "Acesso negado" (RF-FE-003, "Comportamentos e mensagens").
  if (formulario.falha?.tipo === 'permissao') return <AcessoNegado />

  return (
    <div className="container py-4 py-lg-5">
      <div className="row justify-content-center">
        <div className="col-lg-8">
          <Link to={textos.rota}>{textos.voltar}</Link>
          <h1 className="mt-2">{textos.tituloNovo}</h1>
          <Card className="shadow-sm">
            <Card.Body>
              <FormularioPessoa
                textos={textos}
                formulario={formulario}
                rotuloEnviar={textos.botaoCadastrar}
                rotuloEnviando="Cadastrando…"
              />
            </Card.Body>
          </Card>
        </div>
      </div>
    </div>
  )
}

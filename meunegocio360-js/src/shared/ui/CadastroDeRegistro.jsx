import Card from 'react-bootstrap/Card'
import { Link, useNavigate } from 'react-router'
import { useDocumentTitle } from '../lib/useDocumentTitle.js'
import AcessoNegado from './AcessoNegado.jsx'

/**
 * Tela de cadastro de um registro, ex.: /clientes/novo, /fornecedores/novo e
 * /catalogo/novo (RF-FE-003, RF-FE-004 e RF-FE-005, "Telas e rotas").
 *
 * @param {object} props
 * @param {{textos: object, hooks: object}} props.cadastro
 * @param {(opcoes: object) => {envio: {falha: object|null}}} props.useFormulario
 *   hook do formulário do recurso (referência estável), ex.: useFormularioPessoa
 * @param {import('react').ComponentType<object>} props.Formulario  recebe
 *   textos, formulario, rotuloEnviar, rotuloEnviando e edicao
 */
export function CadastroDeRegistro({ cadastro, useFormulario, Formulario }) {
  const { textos, hooks } = cadastro
  useDocumentTitle(textos.tituloNovo)
  const navigate = useNavigate()
  const cadastrar = hooks.useCadastrar()
  const formulario = useFormulario({
    textos,
    registro: null,
    salvar: cadastrar.mutateAsync,
    aoSalvar: () =>
      navigate(textos.rota, {
        state: { mensagemSucesso: textos.cadastrado },
      }),
  })

  // 403: página "Acesso negado" (RF-FE-003, "Comportamentos e mensagens").
  if (formulario.envio.falha?.tipo === 'permissao') return <AcessoNegado />

  return (
    <div className="container py-4 py-lg-5">
      <div className="row justify-content-center">
        <div className="col-lg-8">
          <Link to={textos.rota}>{textos.voltar}</Link>
          <h1 className="mt-2">{textos.tituloNovo}</h1>
          <Card className="shadow-sm">
            <Card.Body>
              <Formulario
                textos={textos}
                formulario={formulario}
                rotuloEnviar={textos.botaoCadastrar}
                rotuloEnviando="Cadastrando…"
                edicao={false}
              />
            </Card.Body>
          </Card>
        </div>
      </div>
    </div>
  )
}

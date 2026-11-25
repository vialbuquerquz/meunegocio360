import Card from 'react-bootstrap/Card'
import { Link, useNavigate } from 'react-router'
import { useDocumentTitle } from '../../../shared/lib/useDocumentTitle.js'
import AcessoNegado from '../../../shared/ui/AcessoNegado.jsx'
import { FormularioCliente } from '../components/FormularioCliente.jsx'
import { useFormularioCliente } from '../hooks/useFormularioCliente.js'
import { useCadastrarCliente } from '../hooks/useMutacoesClientes.js'

/** Cadastro de cliente, rota /clientes/novo (RF-FE-003, "Telas e rotas"). */
export default function NovoClientePage() {
  useDocumentTitle('Novo cliente')
  const navigate = useNavigate()
  const cadastrar = useCadastrarCliente()
  const formulario = useFormularioCliente({
    cliente: null,
    salvar: cadastrar.mutateAsync,
    aoSalvar: () =>
      navigate('/clientes', {
        state: { mensagemSucesso: 'Cliente cadastrado com sucesso.' },
      }),
  })

  // 403: página "Acesso negado" (RF-FE-003, "Comportamentos e mensagens").
  if (formulario.falha?.tipo === 'permissao') return <AcessoNegado />

  return (
    <main className="container py-4 py-lg-5">
      <div className="row justify-content-center">
        <div className="col-lg-8">
          <Link to="/clientes">Voltar para clientes</Link>
          <h1 className="mt-2">Novo cliente</h1>
          <Card className="shadow-sm">
            <Card.Body>
              <FormularioCliente
                formulario={formulario}
                rotuloEnviar="Cadastrar cliente"
                rotuloEnviando="Cadastrando…"
              />
            </Card.Body>
          </Card>
        </div>
      </div>
    </main>
  )
}

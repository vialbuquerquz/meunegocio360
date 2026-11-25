import { useState } from 'react'
import Card from 'react-bootstrap/Card'
import Spinner from 'react-bootstrap/Spinner'
import { Link, useNavigate, useParams } from 'react-router'
import { ApiError } from '../../../shared/lib/http.js'
import { useDocumentTitle } from '../../../shared/lib/useDocumentTitle.js'
import AcessoNegado from '../../../shared/ui/AcessoNegado.jsx'
import { ErrorAlert } from '../../../shared/ui/ErrorAlert.jsx'
import { StatusBadge } from '../../../shared/ui/StatusBadge.jsx'
import { FormularioCliente } from '../components/FormularioCliente.jsx'
import { useCliente } from '../hooks/useCliente.js'
import { useFormularioCliente } from '../hooks/useFormularioCliente.js'
import { useAtualizarCliente } from '../hooks/useMutacoesClientes.js'

/** Formulário de edição; montado com o cliente já carregado. */
function EdicaoCliente({ cliente, recarregar }) {
  const navigate = useNavigate()
  const atualizar = useAtualizarCliente()
  // A versão lida fica fixa até "Recarregar dados": uma atualização do cache em
  // segundo plano nunca troca a versão por baixo do formulário, senão um novo
  // "Salvar" depois de um conflito sobrescreveria a alteração do outro acesso.
  const [versaoLida, setVersaoLida] = useState(cliente.versao)
  const formulario = useFormularioCliente({
    cliente,
    salvar: (dados) =>
      atualizar.mutateAsync({
        id: cliente.id,
        dados: { ...dados, versao: versaoLida },
      }),
    aoSalvar: () =>
      navigate('/clientes', {
        state: { mensagemSucesso: 'Cliente atualizado com sucesso.' },
      }),
    recarregar: async () => {
      const atual = await recarregar()
      if (atual) setVersaoLida(atual.versao)
      return atual
    },
  })

  if (formulario.falha?.tipo === 'permissao') return <AcessoNegado />

  return (
    <FormularioCliente
      formulario={formulario}
      rotuloEnviar="Salvar alterações"
      rotuloEnviando="Salvando…"
    />
  )
}

function ClienteNaoEncontrado() {
  useDocumentTitle('Cliente não encontrado')
  return (
    <main className="container py-5 text-center">
      <h1>Cliente não encontrado</h1>
      <p className="text-body-secondary">
        O cliente procurado não existe ou foi excluído.
      </p>
      <Link to="/clientes">Voltar para clientes</Link>
    </main>
  )
}

/** Edição de cliente, rota /clientes/:id (RF-FE-003, "Telas e rotas"). */
export default function EditarClientePage() {
  useDocumentTitle('Editar cliente')
  const { id } = useParams()
  const consulta = useCliente(id)
  const erro = consulta.error

  if (erro instanceof ApiError) {
    // Id inexistente (404) ou malformado (400): "Cliente não encontrado".
    if (erro.code === 'CUSTOMER_NOT_FOUND' || erro.status === 400) {
      return <ClienteNaoEncontrado />
    }
    if (erro.status === 403) return <AcessoNegado />
  }

  return (
    <main className="container py-4 py-lg-5">
      <div className="row justify-content-center">
        <div className="col-lg-8">
          <Link to="/clientes">Voltar para clientes</Link>
          <h1 className="mt-2">Editar cliente</h1>

          {consulta.isPending && (
            <div role="status" className="d-flex align-items-center gap-2">
              <Spinner animation="border" size="sm" aria-hidden="true" />
              <span>Carregando o cliente…</span>
            </div>
          )}

          {consulta.isError && (
            <ErrorAlert
              acao={{
                rotulo: 'Tentar novamente',
                aoClicar: () => consulta.refetch(),
              }}
            >
              não foi possível carregar o cliente.
            </ErrorAlert>
          )}

          {consulta.isSuccess && (
            <>
              <p className="d-flex align-items-center gap-2">
                Situação: <StatusBadge ativo={consulta.data.ativo} />
              </p>
              <Card className="shadow-sm">
                <Card.Body>
                  <EdicaoCliente
                    cliente={consulta.data}
                    recarregar={async () => (await consulta.refetch()).data}
                  />
                </Card.Body>
              </Card>
            </>
          )}
        </div>
      </div>
    </main>
  )
}

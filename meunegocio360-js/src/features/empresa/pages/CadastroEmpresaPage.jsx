import { useState } from 'react'
import Card from 'react-bootstrap/Card'
import { Navigate } from 'react-router'
import { useDocumentTitle } from '../../../shared/lib/useDocumentTitle.js'
import { EmpresasInativas } from '../components/EmpresasInativas.jsx'
import { FormularioEmpresa } from '../components/FormularioEmpresa.jsx'
import { useEmpresa } from '../hooks/useEmpresa.js'
import { useFormularioEmpresa } from '../hooks/useFormularioEmpresa.js'
import { useCadastrarEmpresa } from '../hooks/useMutacoesEmpresa.js'

const MENSAGEM_CADASTRO = 'Empresa cadastrada com sucesso.'
const MENSAGEM_REATIVACAO = 'Empresa reativada com sucesso.'

/**
 * Primeiro cadastro da empresa, rota /empresa/cadastro (RF-FE-002, "Telas e rotas").
 * Acesso de ADMIN (RequireRole na rota). Com empresa ativa, vai para /empresa.
 *
 * Também lista as empresas inativas (GET /empresa/inativas) com a ação Reativar,
 * para que a reativação continue disponível depois de recarregar a página.
 * Após cadastrar ou reativar, atualiza o EmpresaProvider e leva ao início.
 */
export default function CadastroEmpresaPage() {
  useDocumentTitle('Cadastre sua empresa')
  const { estado, definirEmpresa } = useEmpresa()
  const cadastrar = useCadastrarEmpresa()
  const [mensagemSucesso, setMensagemSucesso] = useState(null)

  // A mensagem é definida antes de atualizar a empresa: a rota abaixo decide o destino.
  function concluir(mensagem, empresa) {
    setMensagemSucesso(mensagem)
    definirEmpresa(empresa)
  }

  const formulario = useFormularioEmpresa({
    empresa: null,
    salvar: cadastrar.mutateAsync,
    aoSalvar: (empresa) => concluir(MENSAGEM_CADASTRO, empresa),
  })

  if (estado === 'ativa') {
    return mensagemSucesso ? (
      <Navigate to="/" replace state={{ mensagemSucesso }} />
    ) : (
      <Navigate to="/empresa" replace />
    )
  }

  return (
    <main className="container py-4 py-lg-5">
      <div className="row justify-content-center">
        <div className="col-lg-8">
          <h1>Cadastre sua empresa</h1>
          <p className="text-body-secondary">
            Esses dados identificam o seu negócio em todos os módulos do
            sistema.
          </p>

          <EmpresasInativas
            aoReativar={(empresa) => concluir(MENSAGEM_REATIVACAO, empresa)}
          />

          <h2 className="h4">Cadastrar nova empresa</h2>
          <Card className="shadow-sm">
            <Card.Body>
              <FormularioEmpresa
                formulario={formulario}
                rotuloEnviar="Cadastrar empresa"
                rotuloEnviando="Cadastrando…"
              />
            </Card.Body>
          </Card>
        </div>
      </div>
    </main>
  )
}

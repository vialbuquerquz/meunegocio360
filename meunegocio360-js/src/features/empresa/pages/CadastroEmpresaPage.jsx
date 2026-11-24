import { useState } from 'react'
import Card from 'react-bootstrap/Card'
import { Navigate } from 'react-router'
import { useDocumentTitle } from '../../../shared/lib/useDocumentTitle.js'
import { FormularioEmpresa } from '../components/FormularioEmpresa.jsx'
import { useEmpresa } from '../hooks/useEmpresa.js'
import { useFormularioEmpresa } from '../hooks/useFormularioEmpresa.js'
import { useCadastrarEmpresa } from '../hooks/useMutacoesEmpresa.js'

const MENSAGEM_SUCESSO = 'Empresa cadastrada com sucesso.'

/**
 * Primeiro cadastro da empresa, rota /empresa/cadastro (RF-FE-002, "Telas e rotas").
 * Acesso de ADMIN (RequireRole na rota). Com empresa ativa, vai para /empresa;
 * depois do 201, atualiza o EmpresaProvider e leva ao início com a mensagem.
 */
export default function CadastroEmpresaPage() {
  useDocumentTitle('Cadastre sua empresa')
  const { estado, definirEmpresa } = useEmpresa()
  const cadastrar = useCadastrarEmpresa()
  const [concluido, setConcluido] = useState(false)
  const formulario = useFormularioEmpresa({
    empresa: null,
    salvar: cadastrar.mutateAsync,
    aoSalvar: (empresa) => {
      // Marcado antes de atualizar a empresa: a rota abaixo decide o destino.
      setConcluido(true)
      definirEmpresa(empresa)
    },
  })

  if (estado === 'ativa') {
    return concluido ? (
      <Navigate to="/" replace state={{ mensagemSucesso: MENSAGEM_SUCESSO }} />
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

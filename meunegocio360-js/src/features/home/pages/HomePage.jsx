import Alert from 'react-bootstrap/Alert'
import Button from 'react-bootstrap/Button'
import Card from 'react-bootstrap/Card'
import Spinner from 'react-bootstrap/Spinner'
import { rotuloDoPerfil } from '../../../shared/lib/accessProfiles.js'
import { useDocumentTitle } from '../../../shared/lib/useDocumentTitle.js'
import { useAuth, useUsuarioAtual } from '../../auth/index.js'

/**
 * Página inicial provisória (RF-FE-001): saudação e dados do usuário. A barra
 * de navegação e o botão Sair passaram para o AppLayout (RF-FE-002). Os dados
 * vêm de GET /auth/me. Será substituída pelo dashboard.
 */
export default function HomePage() {
  useDocumentTitle('Início')
  const { usuario } = useAuth()
  const consulta = useUsuarioAtual()

  return (
    <div className="container py-5">
      <h1 className="mb-4">Olá, {usuario?.nome}</h1>

      <Card className="shadow-sm">
        <Card.Body>
          <Card.Title as="h2" className="h4">
            Seus dados
          </Card.Title>

          {consulta.isPending && (
            <div role="status" className="d-flex align-items-center gap-2">
              <Spinner animation="border" size="sm" aria-hidden="true" />
              <span>Carregando seus dados…</span>
            </div>
          )}

          {consulta.isError && (
            <Alert variant="danger" role="alert" transition={false}>
              <p>
                <strong>Erro:</strong> não foi possível carregar seus dados.
              </p>
              <Button variant="outline-dark" onClick={() => consulta.refetch()}>
                Tentar novamente
              </Button>
            </Alert>
          )}

          {consulta.isSuccess && (
            <dl className="row mb-0">
              <dt className="col-sm-3">E-mail</dt>
              <dd className="col-sm-9 text-break">{consulta.data.email}</dd>
              <dt className="col-sm-3">Perfil</dt>
              <dd className="col-sm-9 mb-0">
                {rotuloDoPerfil(consulta.data.perfil)}
              </dd>
            </dl>
          )}
        </Card.Body>
      </Card>
    </div>
  )
}

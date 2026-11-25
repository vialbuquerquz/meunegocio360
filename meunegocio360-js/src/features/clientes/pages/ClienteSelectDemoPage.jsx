import { useState } from 'react'
import Button from 'react-bootstrap/Button'
import Card from 'react-bootstrap/Card'
import {
  formatarDocumento,
  TIPO_PESSOA,
} from '../../../shared/lib/documentos.js'
import { useDocumentTitle } from '../../../shared/lib/useDocumentTitle.js'
import { ClienteSelect } from '../components/ClienteSelect.jsx'

/**
 * Rota de apoio /dev/cliente-select (RF-FE-003, "Seletor ClienteSelect"):
 * verifica o seletor enquanto nenhuma tela o consome. Registrada SOMENTE em
 * desenvolvimento (import.meta.env.DEV).
 */
export default function ClienteSelectDemoPage() {
  useDocumentTitle('ClienteSelect (desenvolvimento)')
  const [cliente, setCliente] = useState(null)

  return (
    <main className="container py-4 py-lg-5">
      <div className="row justify-content-center">
        <div className="col-lg-6">
          <h1>ClienteSelect</h1>
          <p className="text-body-secondary">
            Página de apoio, disponível só em desenvolvimento.
          </p>
          <Card className="shadow-sm">
            <Card.Body>
              <ClienteSelect value={cliente} onChange={setCliente} />
              <p className="mb-2" aria-live="polite">
                {cliente ? (
                  <>
                    Selecionado: <strong>{cliente.nome}</strong> (
                    {formatarDocumento(
                      cliente.documento,
                      cliente.documento.length === 14
                        ? TIPO_PESSOA.JURIDICA
                        : TIPO_PESSOA.FISICA,
                    )}
                    )
                  </>
                ) : (
                  'Nenhum cliente selecionado.'
                )}
              </p>
              <Button
                type="button"
                variant="outline-dark"
                onClick={() => setCliente(null)}
              >
                Limpar seleção
              </Button>
            </Card.Body>
          </Card>
        </div>
      </div>
    </main>
  )
}

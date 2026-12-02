import { useState } from 'react'
import Button from 'react-bootstrap/Button'
import Card from 'react-bootstrap/Card'
import { formatarDocumento, TIPO_PESSOA } from '../lib/documentos.js'
import { useDocumentTitle } from '../lib/useDocumentTitle.js'

/**
 * Página de apoio dos seletores de pessoa, ex.: /dev/cliente-select e
 * /dev/fornecedor-select (RF-FE-003 e RF-FE-004, "Seletor"): verifica o seletor
 * enquanto nenhuma tela o consome. As rotas são registradas SOMENTE em
 * desenvolvimento (import.meta.env.DEV).
 *
 * @param {object} props
 * @param {string} props.nome  nome do componente, ex.: "ClienteSelect"
 * @param {import('react').ComponentType<{value: object|null, onChange: Function}>} props.Seletor
 * @param {string} props.textoNenhum  ex.: "Nenhum cliente selecionado."
 */
export function SeletorDePessoaDemo({ nome, Seletor, textoNenhum }) {
  useDocumentTitle(`${nome} (desenvolvimento)`)
  const [selecionado, setSelecionado] = useState(null)

  return (
    <div className="container py-4 py-lg-5">
      <div className="row justify-content-center">
        <div className="col-lg-6">
          <h1>{nome}</h1>
          <p className="text-body-secondary">
            Página de apoio, disponível só em desenvolvimento.
          </p>
          <Card className="shadow-sm">
            <Card.Body>
              <Seletor value={selecionado} onChange={setSelecionado} />
              <p className="mb-2" aria-live="polite">
                {selecionado ? (
                  <>
                    Selecionado: <strong>{selecionado.nome}</strong> (
                    {formatarDocumento(
                      selecionado.documento,
                      selecionado.documento.length === 14
                        ? TIPO_PESSOA.JURIDICA
                        : TIPO_PESSOA.FISICA,
                    )}
                    )
                  </>
                ) : (
                  textoNenhum
                )}
              </p>
              <Button
                type="button"
                variant="outline-dark"
                onClick={() => setSelecionado(null)}
              >
                Limpar seleção
              </Button>
            </Card.Body>
          </Card>
        </div>
      </div>
    </div>
  )
}

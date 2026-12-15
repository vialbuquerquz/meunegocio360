import { useState } from 'react'
import Button from 'react-bootstrap/Button'
import Card from 'react-bootstrap/Card'
import Form from 'react-bootstrap/Form'
import { formatarMoeda } from '../../../shared/lib/moeda.js'
import { useDocumentTitle } from '../../../shared/lib/useDocumentTitle.js'
import { ItemCatalogoSelect } from '../components/ItemCatalogoSelect.jsx'
import { ROTULO_DO_TIPO, TIPO_ITEM } from '../tipos.js'

/**
 * Rota de apoio /dev/item-select (RF-FE-005, "Seletor ItemCatalogoSelect"):
 * verifica o seletor com e sem o filtro `tipo` enquanto nenhuma tela o consome.
 * Registrada SOMENTE em desenvolvimento (import.meta.env.DEV).
 */
export default function ItemSelectDemoPage() {
  useDocumentTitle('ItemCatalogoSelect (desenvolvimento)')
  const [tipo, setTipo] = useState('')
  const [item, setItem] = useState(null)

  function trocarTipo(evento) {
    setTipo(evento.target.value)
    setItem(null)
  }

  return (
    <div className="container py-4 py-lg-5">
      <div className="row justify-content-center">
        <div className="col-lg-6">
          <h1>ItemCatalogoSelect</h1>
          <p className="text-body-secondary">
            Página de apoio, disponível só em desenvolvimento.
          </p>
          <Card className="shadow-sm">
            <Card.Body>
              <Form.Group className="mb-3" controlId="demo-tipo">
                <Form.Label>Propriedade tipo do seletor</Form.Label>
                <Form.Select value={tipo} onChange={trocarTipo}>
                  <option value="">Sem filtro (produtos e serviços)</option>
                  <option value={TIPO_ITEM.PRODUTO}>
                    PRODUTO (telas de estoque)
                  </option>
                  <option value={TIPO_ITEM.SERVICO}>SERVICO</option>
                </Form.Select>
              </Form.Group>
              {/* Remontado ao trocar o tipo: começa sem texto e sem seleção. */}
              <ItemCatalogoSelect
                key={tipo || 'todos'}
                tipo={tipo || undefined}
                value={item}
                onChange={setItem}
              />
              <p className="mb-2" aria-live="polite">
                {item ? (
                  <>
                    Selecionado: <strong>{item.nome}</strong>
                    {item.codigo && ` (${item.codigo})`} —{' '}
                    {ROTULO_DO_TIPO[item.tipo]} — {formatarMoeda(item.preco)}
                  </>
                ) : (
                  'Nenhum item selecionado.'
                )}
              </p>
              <Button
                type="button"
                variant="outline-dark"
                onClick={() => setItem(null)}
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

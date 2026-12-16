import Card from 'react-bootstrap/Card'
import { Link } from 'react-router'
import { useDocumentTitle } from '../../../shared/lib/useDocumentTitle.js'
import { FormularioVenda } from '../components/FormularioVenda.jsx'
import { useFormularioVenda } from '../hooks/useFormularioVenda.js'

/** Nova venda em rascunho, rota /vendas/nova (RF-FE-007, "Telas e rotas"). */
export default function NovaVendaPage() {
  useDocumentTitle('Nova venda')
  const formulario = useFormularioVenda({ venda: null })

  return (
    <div className="container py-4 py-lg-5">
      <Link to="/vendas">Voltar para as vendas</Link>
      <h1 className="mt-2">Nova venda</h1>
      <Card className="shadow-sm">
        <Card.Body>
          <FormularioVenda formulario={formulario} salvo={false} />
        </Card.Body>
      </Card>
    </div>
  )
}

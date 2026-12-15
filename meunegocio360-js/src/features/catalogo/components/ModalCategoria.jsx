import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import Button from 'react-bootstrap/Button'
import Form from 'react-bootstrap/Form'
import Modal from 'react-bootstrap/Modal'
import Spinner from 'react-bootstrap/Spinner'
import { useEnvioDeFormulario } from '../../../shared/lib/useEnvioDeFormulario.js'
import {
  Campo,
  FalhaDoFormulario,
} from '../../../shared/ui/PartesDoFormulario.jsx'
import { CADASTRO_CATEGORIAS } from '../cadastro.js'
import { esquemaCategoria, MENSAGENS_CATEGORIA } from '../schemas.js'

const { textos, hooks } = CADASTRO_CATEGORIAS

const valoresDoFormulario = (categoria) => ({ nome: categoria?.nome ?? '' })

const MENSAGENS_DO_SERVIDOR = { nome: () => MENSAGENS_CATEGORIA.nomeTamanho }

// Não há consulta de categoria por id (RF-BE-005): no conflito de versão e na
// categoria excluída, a lista é atualizada (invalidação) e a pessoa confere.
const MENSAGENS_PROPRIAS = {
  desatualizada: textos.alteradoNaLista,
  inexistente: textos.naoExisteMais,
}

/**
 * Modal de "Nova categoria" e de "Renomear" (RF-FE-005, "Telas e rotas" e
 * "Comportamentos e mensagens"). Nome de 2 a 80 caracteres; nome repetido
 * (409 CATEGORY_NAME_DUPLICATE) aparece no campo. O modal prende o foco, Esc
 * fecha e, ao fechar, o foco volta ao botão que o abriu (react-bootstrap).
 *
 * Montado a cada abertura (a página usa `key`), então começa sempre limpo.
 *
 * @param {object} props
 * @param {object|null} props.categoria  null para criar; a categoria para renomear
 * @param {() => void} props.aoFechar
 * @param {(mensagem: string) => void} props.aoSalvar
 */
export function ModalCategoria({ categoria, aoFechar, aoSalvar }) {
  const renomear = Boolean(categoria)
  const cadastrar = hooks.useCadastrar()
  const atualizar = hooks.useAtualizar()
  const form = useForm({
    resolver: zodResolver(esquemaCategoria),
    defaultValues: valoresDoFormulario(categoria),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    shouldFocusError: true,
  })
  const {
    register,
    setError,
    setFocus,
    formState: { errors },
  } = form

  const envio = useEnvioDeFormulario({
    form,
    salvar: renomear
      ? (dados) =>
          atualizar.mutateAsync({
            id: categoria.id,
            dados: { ...dados, versao: categoria.versao },
          })
      : cadastrar.mutateAsync,
    aoSalvar: () => aoSalvar(renomear ? textos.atualizado : textos.cadastrado),
    valoresDoFormulario,
    mensagensDoServidor: MENSAGENS_DO_SERVIDOR,
    tratarErroDeNegocio: (code) => {
      if (code === textos.codigos.duplicado) {
        setError('nome', { type: 'server', message: textos.duplicado })
        setFocus('nome')
        return true
      }
      if (code === 'VERSION_CONFLICT') return { tipo: 'desatualizada' }
      if (code === textos.codigos.naoEncontrado) return { tipo: 'inexistente' }
      return false
    },
  })

  const titulo = renomear ? 'Renomear categoria' : textos.botaoNovo

  return (
    <Modal
      show
      onHide={envio.enviando ? undefined : aoFechar}
      backdrop={envio.enviando ? 'static' : true}
      keyboard={!envio.enviando}
      restoreFocus
      centered
      aria-labelledby="modal-categoria-titulo"
    >
      <Form noValidate onSubmit={envio.enviar}>
        <Modal.Header closeButton={!envio.enviando} closeLabel="Fechar">
          <Modal.Title id="modal-categoria-titulo" as="h2" className="h5">
            {titulo}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <FalhaDoFormulario
            textos={textos}
            envio={envio}
            mensagensProprias={MENSAGENS_PROPRIAS}
          />
          <Campo id="categoria-nome" rotulo="Nome" erro={errors.nome}>
            {(aria) => (
              <Form.Control
                type="text"
                autoComplete="off"
                maxLength={80}
                autoFocus
                {...aria}
                {...register('nome')}
              />
            )}
          </Campo>
        </Modal.Body>
        <Modal.Footer>
          <Button
            type="button"
            variant="outline-dark"
            onClick={aoFechar}
            disabled={envio.enviando}
          >
            Cancelar
          </Button>
          <Button type="submit" variant="primary" disabled={envio.enviando}>
            {envio.enviando ? (
              <>
                <Spinner
                  as="span"
                  animation="border"
                  size="sm"
                  aria-hidden="true"
                  className="me-2"
                />
                Salvando…
              </>
            ) : renomear ? (
              'Salvar nome'
            ) : (
              textos.botaoCadastrar
            )}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  )
}

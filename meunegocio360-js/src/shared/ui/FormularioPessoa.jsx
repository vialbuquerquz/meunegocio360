import { Controller } from 'react-hook-form'
import Button from 'react-bootstrap/Button'
import Form from 'react-bootstrap/Form'
import Spinner from 'react-bootstrap/Spinner'
import { Link } from 'react-router'
import { formatarTelefone, TIPO_PESSOA } from '../lib/documentos.js'
import { DocumentoInput } from './DocumentoInput.jsx'
import { ErrorAlert } from './ErrorAlert.jsx'

const MENSAGENS_DE_FALHA = {
  invalido:
    'Alguns dados não foram aceitos. Revise o formulário e tente novamente.',
  indisponivel:
    'Não foi possível salvar agora. Verifique sua conexão e tente novamente.',
}

/** Rótulo visível e mensagem ligada por aria-describedby e anunciada (RNF-FE-21, 22). */
function Campo({ id, rotulo, opcional = false, erro, ajuda, children }) {
  const idErro = `${id}-erro`
  const idAjuda = `${id}-ajuda`
  const descricao = [erro && idErro, ajuda && idAjuda].filter(Boolean).join(' ')
  return (
    <Form.Group className="mb-3" controlId={id}>
      <Form.Label>
        {rotulo}
        {opcional && <span className="text-body-secondary"> (opcional)</span>}
      </Form.Label>
      {children({
        isInvalid: Boolean(erro),
        'aria-invalid': Boolean(erro),
        'aria-describedby': descricao || undefined,
      })}
      {erro && (
        <Form.Control.Feedback type="invalid" id={idErro} role="alert">
          {erro.message}
        </Form.Control.Feedback>
      )}
      {ajuda && (
        <Form.Text id={idAjuda} role="status" className="d-block">
          {ajuda}
        </Form.Text>
      )}
    </Form.Group>
  )
}

/**
 * Formulário de pessoa (RF-FE-003, "Formulário"; RF-FE-004, "Formulário";
 * RNF-FE-20 a 25, 28), usado no cadastro e na edição de clientes e de
 * fornecedores. Rótulos, ids e mensagens do recurso vêm de `textos`.
 */
export function FormularioPessoa({
  textos,
  formulario,
  rotuloEnviar,
  rotuloEnviando,
}) {
  const {
    form,
    enviar,
    enviando,
    falha,
    avisoDocumento,
    aoTrocarTipo,
    recarregarDados,
    recarregando,
  } = formulario
  const {
    register,
    control,
    watch,
    formState: { errors },
  } = form
  const tipo = watch('tipoPessoa')

  const prefixo = textos.idPrefixo
  const mensagensDeFalha = {
    ...MENSAGENS_DE_FALHA,
    versao: textos.alteradoNoFormulario,
    permissao: textos.semPermissao,
  }

  let acao
  if (falha?.tipo === 'versao') {
    acao = {
      rotulo: 'Recarregar dados',
      aoClicar: recarregarDados,
      desabilitada: recarregando,
    }
  } else if (falha?.tipo === 'indisponivel') {
    acao = {
      rotulo: 'Tentar novamente',
      aoClicar: enviar,
      desabilitada: enviando,
    }
  }

  return (
    <Form noValidate onSubmit={enviar}>
      {falha?.tipo === 'empresa' && (
        <ErrorAlert>
          Cadastre ou ative a empresa para continuar.{' '}
          <Link to="/empresa">Ir para Empresa</Link>
        </ErrorAlert>
      )}
      {falha && falha.tipo !== 'empresa' && (
        <ErrorAlert acao={acao}>{mensagensDeFalha[falha.tipo]}</ErrorAlert>
      )}

      <fieldset
        className="mb-3"
        aria-describedby={
          errors.tipoPessoa ? `${prefixo}-tipo-erro` : undefined
        }
      >
        <legend className="form-label fs-6 mb-2">Tipo de pessoa</legend>
        <div className="d-flex flex-wrap gap-4">
          <Form.Check
            type="radio"
            id={`${prefixo}-tipo-fisica`}
            label="Pessoa física"
            value={TIPO_PESSOA.FISICA}
            isInvalid={Boolean(errors.tipoPessoa)}
            {...register('tipoPessoa', { onChange: aoTrocarTipo })}
          />
          <Form.Check
            type="radio"
            id={`${prefixo}-tipo-juridica`}
            label="Pessoa jurídica"
            value={TIPO_PESSOA.JURIDICA}
            isInvalid={Boolean(errors.tipoPessoa)}
            {...register('tipoPessoa', { onChange: aoTrocarTipo })}
          />
        </div>
        {errors.tipoPessoa && (
          <div
            id={`${prefixo}-tipo-erro`}
            role="alert"
            className="invalid-feedback d-block"
          >
            {errors.tipoPessoa.message}
          </div>
        )}
      </fieldset>

      <Campo
        id={`${prefixo}-nome`}
        rotulo={tipo === TIPO_PESSOA.JURIDICA ? 'Razão social' : 'Nome'}
        erro={errors.nome}
      >
        {(aria) => (
          <Form.Control
            type="text"
            autoComplete="off"
            maxLength={150}
            {...aria}
            {...register('nome')}
          />
        )}
      </Campo>

      <Campo
        id={`${prefixo}-documento`}
        rotulo={
          tipo === TIPO_PESSOA.JURIDICA
            ? 'CNPJ'
            : tipo === TIPO_PESSOA.FISICA
              ? 'CPF'
              : 'CPF ou CNPJ'
        }
        erro={errors.documento}
        ajuda={avisoDocumento}
      >
        {(aria) => (
          <Controller
            name="documento"
            control={control}
            render={({ field }) => (
              <DocumentoInput tipo={tipo} {...aria} {...field} />
            )}
          />
        )}
      </Campo>

      <div className="row">
        <div className="col-md-7">
          <Campo
            id={`${prefixo}-email`}
            rotulo="E-mail"
            opcional
            erro={errors.email}
          >
            {(aria) => (
              <Form.Control
                type="email"
                inputMode="email"
                autoComplete="email"
                maxLength={160}
                {...aria}
                {...register('email')}
              />
            )}
          </Campo>
        </div>
        <div className="col-md-5">
          <Campo
            id={`${prefixo}-telefone`}
            rotulo="Telefone"
            opcional
            erro={errors.telefone}
          >
            {(aria) => (
              <Controller
                name="telefone"
                control={control}
                render={({ field }) => (
                  <Form.Control
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="(00) 00000-0000"
                    {...aria}
                    {...field}
                    onChange={(e) =>
                      field.onChange(formatarTelefone(e.target.value))
                    }
                  />
                )}
              />
            )}
          </Campo>
        </div>
      </div>

      <div className="d-flex flex-column flex-sm-row gap-2 mt-2">
        <Button type="submit" variant="primary" disabled={enviando}>
          {enviando ? (
            <>
              <Spinner
                as="span"
                animation="border"
                size="sm"
                aria-hidden="true"
                className="me-2"
              />
              {rotuloEnviando}
            </>
          ) : (
            rotuloEnviar
          )}
        </Button>
        <Link to={textos.rota} className="btn btn-outline-dark">
          Cancelar
        </Link>
      </div>
    </Form>
  )
}

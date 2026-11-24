import { Controller } from 'react-hook-form'
import Button from 'react-bootstrap/Button'
import Form from 'react-bootstrap/Form'
import Spinner from 'react-bootstrap/Spinner'
import {
  formatarCnpj,
  formatarTelefone,
} from '../../../shared/lib/documentos.js'
import { ErrorAlert } from '../../../shared/ui/ErrorAlert.jsx'
import { FUSOS_HORARIOS, MOEDA } from '../fusos.js'

const MENSAGENS_DE_FALHA = {
  ativa:
    'Já existe uma empresa ativa. Inative-a antes de cadastrar ou reativar outra.',
  versao:
    'Os dados da empresa foram alterados em outro acesso. Recarregue para ver a versão atual; o que você digitou será descartado.',
  permissao: 'Você não tem permissão para alterar os dados da empresa.',
  invalido:
    'Alguns dados não foram aceitos. Revise o formulário e tente novamente.',
  indisponivel:
    'Não foi possível salvar agora. Verifique sua conexão e tente novamente.',
}

/** Rótulo visível, mensagem ligada por aria-describedby e anunciada (RNF-FE-21, 22). */
function Campo({ id, rotulo, opcional = false, erro, children }) {
  const idErro = `${id}-erro`
  return (
    <Form.Group className="mb-3" controlId={id}>
      <Form.Label>
        {rotulo}
        {opcional && <span className="text-body-secondary"> (opcional)</span>}
      </Form.Label>
      {children({
        isInvalid: Boolean(erro),
        'aria-invalid': Boolean(erro),
        'aria-describedby': erro ? idErro : undefined,
      })}
      {erro && (
        <Form.Control.Feedback type="invalid" id={idErro} role="alert">
          {erro.message}
        </Form.Control.Feedback>
      )}
    </Form.Group>
  )
}

/**
 * Formulário da empresa (RF-FE-002, "Formulário da empresa"; RNF-FE-20 a 25, 28).
 * Usado no primeiro cadastro e na edição.
 */
export function FormularioEmpresa({
  formulario,
  rotuloEnviar,
  rotuloEnviando,
  aoCancelar,
}) {
  const { form, enviar, enviando, falha, recarregarDados, recarregando } =
    formulario
  const {
    register,
    control,
    formState: { errors },
  } = form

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
      {falha && (
        <ErrorAlert acao={acao}>{MENSAGENS_DE_FALHA[falha.tipo]}</ErrorAlert>
      )}

      <Campo
        id="empresa-razao-social"
        rotulo="Razão social"
        erro={errors.razaoSocial}
      >
        {(aria) => (
          <Form.Control
            type="text"
            autoComplete="organization"
            maxLength={150}
            {...aria}
            {...register('razaoSocial')}
          />
        )}
      </Campo>

      <Campo
        id="empresa-nome-fantasia"
        rotulo="Nome fantasia"
        opcional
        erro={errors.nomeFantasia}
      >
        {(aria) => (
          <Form.Control
            type="text"
            autoComplete="off"
            maxLength={150}
            {...aria}
            {...register('nomeFantasia')}
          />
        )}
      </Campo>

      <Campo id="empresa-cnpj" rotulo="CNPJ" erro={errors.cnpj}>
        {(aria) => (
          <Controller
            name="cnpj"
            control={control}
            render={({ field }) => (
              <Form.Control
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="00.000.000/0000-00"
                {...aria}
                {...field}
                // Máscara a cada digitação; ao colar, só os dígitos são mantidos.
                onChange={(e) => field.onChange(formatarCnpj(e.target.value))}
              />
            )}
          />
        )}
      </Campo>

      <div className="row">
        <div className="col-md-7">
          <Campo
            id="empresa-email"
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
            id="empresa-telefone"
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

      <div className="row">
        <div className="col-md-7">
          <Campo
            id="empresa-fuso"
            rotulo="Fuso horário"
            erro={errors.fusoHorario}
          >
            {(aria) => (
              <Form.Select {...aria} {...register('fusoHorario')}>
                {FUSOS_HORARIOS.map((fuso) => (
                  <option key={fuso.id} value={fuso.id}>
                    {fuso.rotulo}
                  </option>
                ))}
              </Form.Select>
            )}
          </Campo>
        </div>
        <div className="col-md-5">
          <Form.Group className="mb-3" controlId="empresa-moeda">
            <Form.Label>Moeda</Form.Label>
            <Form.Select
              value={MOEDA}
              disabled
              aria-describedby="empresa-moeda-ajuda"
            >
              <option value={MOEDA}>Real brasileiro (BRL)</option>
            </Form.Select>
            <Form.Text id="empresa-moeda-ajuda">
              Somente real brasileiro nesta versão.
            </Form.Text>
          </Form.Group>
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
        {aoCancelar && (
          <Button
            type="button"
            variant="outline-dark"
            onClick={aoCancelar}
            disabled={enviando}
          >
            Cancelar
          </Button>
        )}
      </div>
    </Form>
  )
}

import { Controller } from 'react-hook-form'
import Form from 'react-bootstrap/Form'
import { formatarTelefone, TIPO_PESSOA } from '../lib/documentos.js'
import { DocumentoInput } from './DocumentoInput.jsx'
import {
  BotoesDoFormulario,
  Campo,
  FalhaDoFormulario,
} from './PartesDoFormulario.jsx'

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
  const { form, envio, avisoDocumento, aoTrocarTipo } = formulario
  const {
    register,
    control,
    watch,
    formState: { errors },
  } = form
  const tipo = watch('tipoPessoa')

  const prefixo = textos.idPrefixo

  return (
    <Form noValidate onSubmit={envio.enviar}>
      <FalhaDoFormulario textos={textos} envio={envio} />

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

      <BotoesDoFormulario
        enviando={envio.enviando}
        rotuloEnviar={rotuloEnviar}
        rotuloEnviando={rotuloEnviando}
        rotaCancelar={textos.rota}
      />
    </Form>
  )
}

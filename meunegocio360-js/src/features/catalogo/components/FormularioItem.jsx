import { Controller } from 'react-hook-form'
import Button from 'react-bootstrap/Button'
import Form from 'react-bootstrap/Form'
import { mascararMoeda, normalizarMoeda } from '../../../shared/lib/moeda.js'
import {
  BotoesDoFormulario,
  Campo,
  FalhaDoFormulario,
} from '../../../shared/ui/PartesDoFormulario.jsx'
import { useCategoriasAtivas } from '../hooks/useCategoriasAtivas.js'
import { ROTULO_DO_TIPO, TIPO_ITEM } from '../tipos.js'

const MAXIMO_DA_DESCRICAO = 500

const MENSAGENS_PROPRIAS = {
  tipoImutavel: 'O tipo do item não pode ser alterado depois de criado.',
}

/** Opções do campo Categoria: "Sem categoria", as ativas e a atual, se inativa. */
function OpcoesDeCategoria({ consulta, categoriaAtual }) {
  const ativas = consulta.data ?? []
  const atualInativa =
    categoriaAtual && !ativas.some((c) => c.id === categoriaAtual.id)
  return (
    <>
      <option value="">Sem categoria</option>
      {ativas.map((categoria) => (
        <option key={categoria.id} value={categoria.id}>
          {categoria.nome}
        </option>
      ))}
      {atualInativa && (
        <option value={categoriaAtual.id}>
          {categoriaAtual.nome} (inativa)
        </option>
      )}
    </>
  )
}

/**
 * Formulário de produto ou serviço (RF-FE-005, "Formulário do item";
 * RNF-FE-20 a 25, 28), usado no cadastro e na edição. Não há campo de estoque
 * mínimo (RN-07 do RF-BE-005).
 *
 * @param {object} props
 * @param {object} props.textos  textos do catálogo
 * @param {ReturnType<typeof import('../hooks/useFormularioItem.js').useFormularioItem>} props.formulario
 * @param {string} props.rotuloEnviar
 * @param {string} props.rotuloEnviando
 * @param {boolean} props.edicao  na edição o tipo fica desabilitado (RN-02)
 */
export function FormularioItem({
  textos,
  formulario,
  rotuloEnviar,
  rotuloEnviando,
  edicao,
}) {
  const { form, envio, aoTrocarTipo, aoAlterarUnidade } = formulario
  const {
    register,
    control,
    watch,
    formState: { errors, defaultValues },
  } = form
  const tipo = watch('tipo')
  const descricao = watch('descricao') ?? ''
  const categorias = useCategoriasAtivas()
  const { categoriaAtual } = formulario

  const ajudaDoTipo = edicao
    ? 'O tipo não pode ser alterado depois de criado.'
    : null

  return (
    <Form noValidate onSubmit={envio.enviar}>
      <FalhaDoFormulario
        textos={textos}
        envio={envio}
        mensagensProprias={MENSAGENS_PROPRIAS}
      />

      <fieldset
        className="mb-3"
        aria-describedby={
          [errors.tipo && 'item-tipo-erro', ajudaDoTipo && 'item-tipo-ajuda']
            .filter(Boolean)
            .join(' ') || undefined
        }
      >
        <legend className="form-label fs-6 mb-2">Tipo</legend>
        <div className="d-flex flex-wrap gap-4">
          {Object.values(TIPO_ITEM).map((valor) =>
            edicao ? (
              // Na edição o tipo é só exibido: o valor lido segue no PUT.
              <Form.Check
                key={valor}
                type="radio"
                id={`item-tipo-${valor.toLowerCase()}`}
                label={ROTULO_DO_TIPO[valor]}
                checked={defaultValues?.tipo === valor}
                disabled
                readOnly
              />
            ) : (
              <Form.Check
                key={valor}
                type="radio"
                id={`item-tipo-${valor.toLowerCase()}`}
                label={ROTULO_DO_TIPO[valor]}
                value={valor}
                isInvalid={Boolean(errors.tipo)}
                {...register('tipo', { onChange: aoTrocarTipo })}
              />
            ),
          )}
        </div>
        {errors.tipo && (
          <div
            id="item-tipo-erro"
            role="alert"
            className="invalid-feedback d-block"
          >
            {errors.tipo.message}
          </div>
        )}
        {ajudaDoTipo && (
          <Form.Text id="item-tipo-ajuda" className="d-block">
            {ajudaDoTipo}
          </Form.Text>
        )}
      </fieldset>

      <div className="row">
        <div className="col-md-4">
          <Campo id="item-codigo" rotulo="Código" opcional erro={errors.codigo}>
            {(aria) => (
              <Form.Control
                type="text"
                autoComplete="off"
                maxLength={40}
                {...aria}
                {...register('codigo')}
              />
            )}
          </Campo>
        </div>
        <div className="col-md-8">
          <Campo id="item-nome" rotulo="Nome" erro={errors.nome}>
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
        </div>
      </div>

      <Campo
        id="item-descricao"
        rotulo="Descrição"
        opcional
        erro={errors.descricao}
        ajuda={`${descricao.length} de ${MAXIMO_DA_DESCRICAO} caracteres`}
        anunciarAjuda={false}
      >
        {(aria) => (
          <Form.Control
            as="textarea"
            rows={3}
            maxLength={MAXIMO_DA_DESCRICAO}
            {...aria}
            {...register('descricao')}
          />
        )}
      </Campo>

      <div className="row">
        <div className="col-md-6">
          <Campo
            id="item-categoria"
            rotulo="Categoria"
            opcional
            erro={errors.categoriaId}
            ajuda={
              categorias.isError
                ? 'Não foi possível carregar as categorias.'
                : undefined
            }
          >
            {(aria) => (
              <>
                {/* Controlado: as opções chegam depois e o valor exibido não pode se perder. */}
                <Controller
                  name="categoriaId"
                  control={control}
                  render={({ field }) => (
                    <Form.Select
                      disabled={categorias.isPending}
                      {...aria}
                      {...field}
                    >
                      {categorias.isPending ? (
                        <option value={field.value}>
                          Carregando categorias…
                        </option>
                      ) : (
                        <OpcoesDeCategoria
                          consulta={categorias}
                          categoriaAtual={categoriaAtual}
                        />
                      )}
                    </Form.Select>
                  )}
                />
                {categorias.isError && (
                  <Button
                    type="button"
                    variant="link"
                    className="px-0"
                    onClick={() => categorias.refetch()}
                  >
                    Tentar carregar as categorias de novo
                  </Button>
                )}
              </>
            )}
          </Campo>
        </div>
        <div className="col-6 col-md-2">
          <Campo id="item-unidade" rotulo="Unidade" erro={errors.unidade}>
            {(aria) => (
              <Controller
                name="unidade"
                control={control}
                render={({ field }) => (
                  <Form.Control
                    type="text"
                    autoComplete="off"
                    maxLength={6}
                    {...aria}
                    {...field}
                    onChange={(evento) => {
                      aoAlterarUnidade()
                      field.onChange(evento.target.value.toUpperCase())
                    }}
                  />
                )}
              />
            )}
          </Campo>
        </div>
        <div className="col-6 col-md-4">
          <Campo id="item-preco" rotulo="Preço (R$)" erro={errors.preco}>
            {(aria) => (
              <Controller
                name="preco"
                control={control}
                render={({ field }) => (
                  <Form.Control
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="0,00"
                    {...aria}
                    {...field}
                    onChange={(evento) =>
                      field.onChange(mascararMoeda(evento.target.value))
                    }
                    onBlur={() => {
                      field.onChange(normalizarMoeda(field.value))
                      field.onBlur()
                    }}
                  />
                )}
              />
            )}
          </Campo>
        </div>
      </div>

      {tipo === '' && !edicao && (
        <p className="text-body-secondary small">
          A unidade é preenchida ao escolher o tipo: UN para produto e H para
          serviço.
        </p>
      )}

      <BotoesDoFormulario
        enviando={envio.enviando}
        rotuloEnviar={rotuloEnviar}
        rotuloEnviando={rotuloEnviando}
        rotaCancelar={textos.rota}
      />
    </Form>
  )
}

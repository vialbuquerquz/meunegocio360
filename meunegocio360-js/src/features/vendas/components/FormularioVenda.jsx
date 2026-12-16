import { useState } from 'react'
import { Controller, useWatch } from 'react-hook-form'
import Button from 'react-bootstrap/Button'
import Form from 'react-bootstrap/Form'
import Spinner from 'react-bootstrap/Spinner'
import { useNavigate } from 'react-router'
import { ItemCatalogoSelect } from '../../catalogo/index.js'
import { ClienteSelect } from '../../clientes/index.js'
import { ConfirmModal } from '../../../shared/ui/ConfirmModal.jsx'
import { Campo } from '../../../shared/ui/PartesDoFormulario.jsx'
import { MAXIMO_DA_OBSERVACAO } from '../schemas.js'
import { FalhaDaVenda } from './FalhaDaVenda.jsx'
import { LinhasDaVenda } from './LinhasDaVenda.jsx'
import { ModalConfirmacao } from './ModalConfirmacao.jsx'

function Carregando({ texto }) {
  return (
    <>
      <Spinner
        as="span"
        animation="border"
        size="sm"
        aria-hidden="true"
        className="me-2"
      />
      {texto}
    </>
  )
}

/**
 * Formulário da venda em rascunho (RF-FE-007, "Formulário da venda" e "Ações
 * do rascunho"): cliente, data, observação e itens, com o total em tempo real.
 * Ações: Salvar rascunho, Confirmar venda (salva e abre o modal), Excluir
 * rascunho (só depois de salvo) e Cancelar (pede confirmação se houver
 * alterações não salvas).
 *
 * @param {object} props
 * @param {ReturnType<typeof import('../hooks/useFormularioVenda.js').useFormularioVenda>} props.formulario
 * @param {boolean} props.salvo  o rascunho já existe no servidor
 */
export function FormularioVenda({ formulario, salvo }) {
  const navigate = useNavigate()
  const { form, linhas, envio, confirmacao, exclusao } = formulario
  const {
    register,
    control,
    formState: { errors, isDirty },
  } = form
  const observacao = useWatch({ control, name: 'observacao' }) ?? ''
  const [descartando, setDescartando] = useState(false)
  const ocupado = envio.enviando || exclusao.excluindo

  function cancelar() {
    if (isDirty) setDescartando(true)
    else navigate('/vendas')
  }

  // Os modais ficam fora do <Form>: o submit do React se propaga pela árvore de
  // componentes (inclusive a partir de portais) e salvaria o rascunho de novo.
  return (
    <>
      <Form noValidate onSubmit={formulario.salvarRascunho}>
        <FalhaDaVenda envio={envio} />

        <div className="row">
          <div className="col-md-8">
            <Controller
              name="cliente"
              control={control}
              render={({ field }) => (
                <ClienteSelect
                  value={field.value}
                  onChange={field.onChange}
                  onBlur={field.onBlur}
                  ref={field.ref}
                  invalid={Boolean(errors.cliente)}
                  mensagemDeErro={errors.cliente?.message}
                />
              )}
            />
          </div>
          <div className="col-md-4">
            <Campo
              id="venda-data"
              rotulo="Data da venda"
              erro={errors.dataVenda}
            >
              {(aria) => (
                <Form.Control
                  type="date"
                  {...aria}
                  {...register('dataVenda')}
                />
              )}
            </Campo>
          </div>
        </div>

        <Campo
          id="venda-observacao"
          rotulo="Observação"
          opcional
          erro={errors.observacao}
          ajuda={`${observacao.length} de ${MAXIMO_DA_OBSERVACAO} caracteres`}
          anunciarAjuda={false}
        >
          {(aria) => (
            <Form.Control
              as="textarea"
              rows={2}
              maxLength={MAXIMO_DA_OBSERVACAO}
              {...aria}
              {...register('observacao')}
            />
          )}
        </Campo>

        <ItemCatalogoSelect
          label="Adicionar item"
          value={null}
          onChange={formulario.adicionarItem}
        />

        <LinhasDaVenda form={form} linhas={linhas} />

        <div className="d-flex flex-column flex-sm-row flex-wrap gap-2 mt-2">
          <Button type="submit" variant="outline-dark" disabled={ocupado}>
            {envio.enviando ? (
              <Carregando texto="Salvando…" />
            ) : (
              'Salvar rascunho'
            )}
          </Button>
          <Button
            type="button"
            variant="primary"
            disabled={ocupado}
            onClick={formulario.pedirConfirmacao}
          >
            Confirmar venda
          </Button>
          {salvo && (
            <Button
              type="button"
              variant="outline-danger"
              disabled={ocupado}
              onClick={exclusao.pedir}
            >
              Excluir rascunho
            </Button>
          )}
          <Button
            type="button"
            variant="outline-dark"
            disabled={ocupado}
            onClick={cancelar}
          >
            Cancelar
          </Button>
        </div>
      </Form>

      <ModalConfirmacao confirmacao={confirmacao} />

      <ConfirmModal
        show={exclusao.aberta}
        titulo="Excluir rascunho"
        rotuloConfirmar="Excluir rascunho"
        rotuloCancelar="Voltar"
        variantConfirmar="danger"
        confirmando={exclusao.excluindo}
        aoConfirmar={exclusao.confirmar}
        aoCancelar={exclusao.cancelar}
      >
        O rascunho e os seus itens serão excluídos. Esta ação não pode ser
        desfeita.
      </ConfirmModal>

      <ConfirmModal
        show={descartando}
        titulo="Descartar alterações"
        rotuloConfirmar="Descartar e sair"
        rotuloCancelar="Continuar editando"
        variantConfirmar="danger"
        aoConfirmar={() => navigate('/vendas')}
        aoCancelar={() => setDescartando(false)}
      >
        Há alterações não salvas nesta venda. Se sair agora, elas serão
        perdidas.
      </ConfirmModal>
    </>
  )
}

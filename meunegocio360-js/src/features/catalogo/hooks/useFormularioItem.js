import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useRef } from 'react'
import { useForm } from 'react-hook-form'
import { moedaNegativa, paraMascara } from '../../../shared/lib/moeda.js'
import { useEnvioDeFormulario } from '../../../shared/lib/useEnvioDeFormulario.js'
import { CADASTRO_CATEGORIAS } from '../cadastro.js'
import { esquemaItem, MENSAGENS_ITEM } from '../schemas.js'
import { UNIDADE_PADRAO } from '../tipos.js'

/** Valores do formulário a partir do item da API (preço com máscara pt-BR). */
function valoresDoFormulario(item) {
  return {
    tipo: item?.tipo ?? '',
    codigo: item?.codigo ?? '',
    nome: item?.nome ?? '',
    descricao: item?.descricao ?? '',
    categoriaId: item?.categoria?.id ?? '',
    unidade: item?.unidade ?? '',
    preco: paraMascara(item?.preco ?? ''),
  }
}

/** Mensagem de cada campo para os `errors[]` de 400 VALIDATION_ERROR. */
const MENSAGENS_DO_SERVIDOR = {
  tipo: () => MENSAGENS_ITEM.tipo,
  codigo: () => MENSAGENS_ITEM.codigo,
  nome: () => MENSAGENS_ITEM.nomeTamanho,
  descricao: () => MENSAGENS_ITEM.descricao,
  unidade: () => MENSAGENS_ITEM.unidadeFormato,
  preco: (valores) =>
    moedaNegativa(valores.preco)
      ? MENSAGENS_ITEM.precoNegativo
      : MENSAGENS_ITEM.precoInvalido,
  categoriaId: () => MENSAGENS_ITEM.categoria,
}

/**
 * Estado e comportamento do formulário de item do catálogo (RF-FE-005,
 * "Formulário do item" e "Comportamentos e mensagens"). Decisões pelo `code`
 * do erro (RNF-FE-14); o envio e os erros comuns ficam em useEnvioDeFormulario.
 *
 * - A unidade acompanha o tipo (UN para produto, H para serviço) enquanto a
 *   pessoa não a alterar.
 * - Na edição, o tipo não é editável: o valor lido segue no PUT (RN-02).
 *
 * @param {object} opcoes
 * @param {object} opcoes.textos  textos do catálogo
 * @param {object|null} opcoes.registro  item da API (null no cadastro)
 * @param {(corpo: object) => Promise<object>} opcoes.salvar
 * @param {(item: object) => void} opcoes.aoSalvar
 * @param {() => Promise<object|null>} [opcoes.recarregar]
 */
export function useFormularioItem({
  textos,
  registro,
  salvar,
  aoSalvar,
  recarregar,
}) {
  const queryClient = useQueryClient()
  const form = useForm({
    resolver: zodResolver(esquemaItem),
    defaultValues: valoresDoFormulario(registro),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    shouldFocusError: true, // RNF-FE-22
  })
  const { setError, setFocus, setValue } = form
  // Na edição a unidade já é a escolhida; no cadastro, segue o tipo até ser alterada.
  const unidadeAlteradaRef = useRef(Boolean(registro))

  function aoTrocarTipo(evento) {
    if (!unidadeAlteradaRef.current) {
      setValue('unidade', UNIDADE_PADRAO[evento.target.value] ?? '')
    }
  }

  function aoAlterarUnidade() {
    unidadeAlteradaRef.current = true
  }

  const envio = useEnvioDeFormulario({
    form,
    salvar,
    aoSalvar,
    recarregar,
    valoresDoFormulario,
    mensagensDoServidor: MENSAGENS_DO_SERVIDOR,
    tratarErroDeNegocio: (code) => {
      if (code === textos.codigos.duplicado) {
        setError('codigo', { type: 'server', message: textos.duplicado })
        setFocus('codigo')
        return true
      }
      if (code === 'CATEGORY_INVALID') {
        // A categoria foi inativada ou excluída em outro acesso: recarrega a lista.
        setError('categoriaId', {
          type: 'server',
          message: MENSAGENS_ITEM.categoria,
        })
        queryClient.invalidateQueries({
          queryKey: CADASTRO_CATEGORIAS.hooks.chaves.todas,
        })
        setFocus('categoriaId')
        return true
      }
      if (code === 'ITEM_TYPE_IMMUTABLE') return { tipo: 'tipoImutavel' }
      return false
    },
  })

  return {
    form,
    envio,
    aoTrocarTipo,
    aoAlterarUnidade,
    // Categoria atual do item em edição: aparece no campo mesmo se inativa.
    categoriaAtual: registro?.categoria ?? null,
  }
}

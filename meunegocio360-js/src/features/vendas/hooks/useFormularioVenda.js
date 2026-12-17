import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useRef, useState } from 'react'
import { useFieldArray, useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { useEmpresa } from '../../empresa/index.js'
import { hojeNoFuso } from '../../../shared/lib/datas.js'
import { ApiError } from '../../../shared/lib/http.js'
import {
  moedaNegativa,
  paraMascara,
  paraMascaraQuantidade,
} from '../../../shared/lib/moeda.js'
import { useEnvioDeFormulario } from '../../../shared/lib/useEnvioDeFormulario.js'
import { esquemaVenda, MENSAGENS_VENDA } from '../schemas.js'
import {
  useAtualizarVenda,
  useConfirmarVenda,
  useCriarVenda,
  useExcluirVenda,
} from './useVendas.js'

const QUANTIDADE_INICIAL = '1'

/** Item do catálogo guardado na linha (o que a linha exibe). */
const itemDaLinha = (item) => ({
  id: item.id,
  nome: item.nome,
  codigo: item.codigo,
  tipo: item.tipo,
  unidade: item.unidade,
})

/** Valores do formulário a partir da venda da API (null = nova venda). */
export function valoresDoFormulario(venda, hoje) {
  return {
    cliente: venda
      ? {
          id: venda.cliente.id,
          nome: venda.cliente.nome,
          documento: venda.cliente.documento,
        }
      : null,
    dataVenda: venda?.dataVenda ?? hoje,
    observacao: venda?.observacao ?? '',
    itens: (venda?.itens ?? []).map((linha) => ({
      item: itemDaLinha({ ...linha, id: linha.itemCatalogoId }),
      quantidade: paraMascaraQuantidade(linha.quantidade),
      preco: paraMascara(linha.precoUnitario),
    })),
  }
}

const CAMPO_DA_LINHA =
  /^itens\[(\d+)\]\.(quantidade|precoUnitario|itemCatalogoId)$/

/**
 * Campo do formulário e mensagem para cada `errors[].field` de 400
 * VALIDATION_ERROR, inclusive os das linhas ("itens[2].quantidade").
 */
function erroDoServidor(field, valores) {
  const linha = CAMPO_DA_LINHA.exec(field)
  if (linha) {
    const [, indice, campo] = linha
    if (campo === 'quantidade') {
      return {
        campo: `itens.${indice}.quantidade`,
        mensagem: MENSAGENS_VENDA.quantidade,
      }
    }
    if (campo === 'precoUnitario') {
      const preco = valores.itens[indice]?.preco
      return {
        campo: `itens.${indice}.preco`,
        mensagem: moedaNegativa(preco)
          ? MENSAGENS_VENDA.precoNegativo
          : MENSAGENS_VENDA.precoInvalido,
      }
    }
    return {
      campo: `itens.${indice}.quantidade`,
      mensagem: MENSAGENS_VENDA.itemInvalido,
    }
  }
  const campos = {
    clienteId: ['cliente', MENSAGENS_VENDA.cliente],
    dataVenda: ['dataVenda', MENSAGENS_VENDA.dataVenda],
    observacao: ['observacao', MENSAGENS_VENDA.observacao],
    itens: ['itens', MENSAGENS_VENDA.itensMaximos],
  }
  if (!(field in campos)) return null
  const [campo, mensagem] = campos[field]
  return { campo, mensagem }
}

/** Aviso do navegador ao fechar a aba ou recarregar com alterações não salvas. */
function useAvisoDeSaida(ativo) {
  useEffect(() => {
    if (!ativo) return undefined
    const avisar = (evento) => {
      evento.preventDefault()
      evento.returnValue = ''
    }
    window.addEventListener('beforeunload', avisar)
    return () => window.removeEventListener('beforeunload', avisar)
  }, [ativo])
}

/**
 * Estado e comportamento do formulário da venda em rascunho (RF-FE-007,
 * "Formulário da venda", "Modal de confirmação" e "Comportamentos e
 * mensagens"). Decisões pelo `code` do erro (RNF-FE-14).
 *
 * - O total é derivado dos valores do formulário a cada renderização, nunca
 *   guardado em estado próprio.
 * - "Confirmar venda" salva o rascunho e então abre o modal; sem itens, mostra
 *   o aviso e não envia nada.
 * - A versão lida fica fixa até "Recarregar dados" (409 VERSION_CONFLICT).
 *
 * @param {object} opcoes
 * @param {object|null} opcoes.venda  rascunho da API (null = nova venda)
 * @param {() => Promise<object|null>} [opcoes.recarregar]  consulta a venda de novo
 * @param {boolean} [opcoes.abrirConfirmacao]  abre o modal ao montar (nova
 *   venda salva por "Confirmar venda")
 */
export function useFormularioVenda({ venda, recarregar, abrirConfirmacao }) {
  const navigate = useNavigate()
  const { empresa } = useEmpresa()
  const criar = useCriarVenda()
  const atualizar = useAtualizarVenda()
  const confirmar = useConfirmarVenda()
  const excluir = useExcluirVenda()

  const form = useForm({
    resolver: zodResolver(esquemaVenda),
    defaultValues: valoresDoFormulario(venda, hojeNoFuso(empresa.fusoHorario)),
    mode: 'onSubmit',
    reValidateMode: 'onChange',
    shouldFocusError: true, // RNF-FE-22
  })
  const linhas = useFieldArray({ control: form.control, name: 'itens' })

  const [versaoLida, setVersaoLida] = useState(venda?.versao ?? null)
  const [confirmacao, setConfirmacao] = useState(
    abrirConfirmacao && venda ? { venda, erro: null } : null,
  )
  const [excluindo, setExcluindo] = useState(null)
  const intencaoRef = useRef('salvar')

  useAvisoDeSaida(form.formState.isDirty)

  /** Erros de negócio da venda, comuns ao salvar e ao confirmar. */
  function tratarErroDeNegocio(code, erro) {
    if (code === 'CUSTOMER_INVALID') {
      form.setError('cliente', {
        type: 'server',
        message: MENSAGENS_VENDA.clienteInativo,
      })
      form.setFocus('cliente')
      return true
    }
    if (code === 'ITEM_INVALID') {
      const indices = erro.errors
        .map(({ field }) => CAMPO_DA_LINHA.exec(field)?.[1])
        .filter((indice) => indice !== undefined)
      if (indices.length === 0) return { tipo: 'itemInvalido' }
      indices.forEach((indice) =>
        form.setError(`itens.${indice}.item`, {
          type: 'server',
          message: MENSAGENS_VENDA.itemInvalido,
        }),
      )
      form.setFocus(`itens.${indices[0]}.quantidade`)
      return true
    }
    const tipos = {
      SALE_WITHOUT_ITEMS: 'semItens',
      SALE_TOTAL_ZERO: 'totalZero',
      SALE_TOTAL_LIMIT_EXCEEDED: 'limite',
      SALE_INVALID_STATUS: 'status',
      SALE_NOT_FOUND: 'naoEncontrada',
    }
    return code in tipos ? { tipo: tipos[code] } : false
  }

  /** Depois de salvar: o formulário passa a mostrar os valores do servidor. */
  function aoSalvar(salva) {
    const confirmarDepois = intencaoRef.current === 'confirmar'
    if (!venda) {
      // Nova venda: a tela passa para /vendas/:id (o detalhe já está em cache).
      form.reset(valoresDoFormulario(salva))
      navigate(`/vendas/${salva.id}`, {
        replace: true,
        state: confirmarDepois
          ? { abrirConfirmacao: true }
          : { mensagemSucesso: 'Rascunho salvo.' },
      })
      return
    }
    setVersaoLida(salva.versao)
    form.reset(valoresDoFormulario(salva))
    if (confirmarDepois) {
      setConfirmacao({ venda: salva, erro: null })
    } else {
      navigate(`/vendas/${salva.id}`, {
        replace: true,
        state: { mensagemSucesso: 'Rascunho salvo.' },
      })
    }
  }

  const envio = useEnvioDeFormulario({
    form,
    salvar: (dados) =>
      venda
        ? atualizar.mutateAsync({
            id: venda.id,
            dados: { ...dados, versao: versaoLida },
          })
        : criar.mutateAsync(dados),
    aoSalvar,
    recarregar: recarregar
      ? async () => {
          const atual = await recarregar()
          if (atual) setVersaoLida(atual.versao)
          return atual
        }
      : undefined,
    valoresDoFormulario: (atual) => valoresDoFormulario(atual),
    erroDoServidor,
    tratarErroDeNegocio,
  })

  /** "Salvar rascunho" (submit do formulário). */
  function salvarRascunho(evento) {
    intencaoRef.current = 'salvar'
    return envio.enviar(evento)
  }

  /** "Confirmar venda": exige ao menos um item antes de qualquer requisição. */
  function pedirConfirmacao(evento) {
    if (form.getValues('itens').length === 0) {
      evento?.preventDefault()
      form.setError('itens', {
        type: 'manual',
        message: MENSAGENS_VENDA.semItens,
      })
      return undefined
    }
    intencaoRef.current = 'confirmar'
    return envio.enviar(evento)
  }

  /** Acrescenta a linha do item escolhido, com o preço do catálogo. */
  function adicionarItem(item) {
    if (!item) return
    form.clearErrors('itens')
    linhas.append(
      {
        item: itemDaLinha(item),
        quantidade: QUANTIDADE_INICIAL,
        preco: paraMascara(item.preco),
      },
      { focusName: `itens.${linhas.fields.length}.quantidade` },
    )
  }

  /** Envia a confirmação; erros de negócio voltam ao formulário. */
  async function confirmarVenda({ parcelas, primeiroVencimento }) {
    if (!confirmacao || confirmar.isPending) return
    const alvo = confirmacao.venda
    try {
      const confirmada = await confirmar.mutateAsync({
        id: alvo.id,
        dados: { versao: alvo.versao, parcelas, primeiroVencimento },
      })
      form.reset(valoresDoFormulario(confirmada))
      navigate(`/vendas/${confirmada.id}`, {
        replace: true,
        state: {
          mensagemSucesso: `Venda nº ${confirmada.numero} confirmada.`,
        },
      })
    } catch (erro) {
      const campo =
        erro instanceof ApiError &&
        erro.code === 'VALIDATION_ERROR' &&
        erro.errors.find((e) => e.field === 'primeiroVencimento')
      if (campo) {
        setConfirmacao({ venda: alvo, erro: { tipo: 'vencimento' } })
        return
      }
      if (
        !(erro instanceof ApiError) ||
        erro.status === 0 ||
        erro.status >= 500
      ) {
        // Rede ou 5xx: o modal continua aberto para tentar de novo.
        setConfirmacao({ venda: alvo, erro: { tipo: 'indisponivel' } })
        return
      }
      setConfirmacao(null)
      envio.tratarErro(erro)
    }
  }

  async function excluirRascunho() {
    if (!venda || excluir.isPending) return
    try {
      await excluir.mutateAsync(venda.id)
      form.reset(form.getValues()) // sem aviso de saída ao voltar à lista
      navigate('/vendas', {
        replace: true,
        state: { mensagemSucesso: 'Rascunho excluído.' },
      })
    } catch (erro) {
      setExcluindo(null)
      envio.tratarErro(erro)
    }
  }

  return {
    form,
    linhas,
    envio,
    salvarRascunho,
    pedirConfirmacao,
    adicionarItem,
    confirmacao: {
      aberta: confirmacao !== null,
      venda: confirmacao?.venda ?? null,
      erro: confirmacao?.erro ?? null,
      confirmando: confirmar.isPending,
      confirmar: confirmarVenda,
      fechar: () => {
        if (!confirmar.isPending) setConfirmacao(null)
      },
    },
    exclusao: {
      aberta: excluindo !== null,
      excluindo: excluir.isPending,
      pedir: () => setExcluindo(true),
      confirmar: excluirRascunho,
      cancelar: () => {
        if (!excluir.isPending) setExcluindo(null)
      },
    },
  }
}

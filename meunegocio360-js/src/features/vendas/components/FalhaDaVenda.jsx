import { Link } from 'react-router'
import { ErrorAlert } from '../../../shared/ui/ErrorAlert.jsx'

// Mensagens por `code` (RF-FE-007, "Comportamentos e mensagens"; RNF-FE-14 e 29).
const MENSAGENS = {
  invalido:
    'Alguns dados não foram aceitos. Revise o formulário e tente novamente.',
  indisponivel:
    'Não foi possível salvar agora. Verifique sua conexão e tente novamente; nada do que você digitou foi perdido.',
  permissao: 'Você não tem permissão para registrar vendas.',
  versao:
    'Esta venda foi alterada em outro acesso. Recarregue para ver a versão atual; o que você digitou será descartado.',
  status: 'Esta venda mudou de situação e a operação não é mais possível.',
  semItens: 'Adicione ao menos um item para confirmar a venda.',
  totalZero:
    'O total da venda precisa ser maior que zero para gerar a cobrança.',
  limite: 'O total do item ou da venda excede o limite permitido.',
  itemInvalido:
    'Um ou mais itens estão inativos ou não existem mais. Remova-os ou escolha outros.',
}

/**
 * Alerta da falha ao salvar, confirmar ou excluir a venda, com "Recarregar
 * dados" no conflito de versão e na mudança de status, e "Tentar novamente" na
 * falha de rede. O que foi digitado só se perde se a pessoa recarregar.
 *
 * @param {{falha: object|null, enviar: Function, enviando: boolean, recarregarDados: Function, recarregando: boolean}} props.envio
 */
export function FalhaDaVenda({ envio }) {
  const { falha } = envio
  if (!falha) return null

  if (falha.tipo === 'empresa') {
    return (
      <ErrorAlert>
        Cadastre ou ative a empresa para continuar.{' '}
        <Link to="/empresa">Ir para Empresa</Link>
      </ErrorAlert>
    )
  }
  if (falha.tipo === 'naoEncontrada') {
    return (
      <ErrorAlert>
        Esta venda não existe mais.{' '}
        <Link to="/vendas">Voltar para as vendas</Link>
      </ErrorAlert>
    )
  }

  let acao
  if (falha.tipo === 'versao' || falha.tipo === 'status') {
    acao = {
      rotulo: 'Recarregar dados',
      aoClicar: envio.recarregarDados,
      desabilitada: envio.recarregando,
    }
  } else if (falha.tipo === 'indisponivel') {
    acao = {
      rotulo: 'Tentar novamente',
      aoClicar: envio.enviar,
      desabilitada: envio.enviando,
    }
  }

  return <ErrorAlert acao={acao}>{MENSAGENS[falha.tipo]}</ErrorAlert>
}

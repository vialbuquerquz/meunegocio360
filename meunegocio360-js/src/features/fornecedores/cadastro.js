import { criarHooksDeCadastro } from '../../shared/lib/hooksDeCadastro.js'
import { criarTextosDeCadastro } from '../../shared/lib/textosDeCadastro.js'
import { fornecedoresApi } from './api/fornecedoresApi.js'

/**
 * Configuração do cadastro de fornecedores usada pelas telas compartilhadas de
 * pessoa (RF-FE-004, "Comportamentos e mensagens"): textos, códigos de erro do
 * RF-BE-004 (SUPPLIER_*) e hooks de dados. Toda escrita invalida as consultas
 * com a chave ["fornecedores"].
 */
export const CADASTRO_FORNECEDORES = Object.freeze({
  textos: criarTextosDeCadastro({
    singular: 'fornecedor',
    plural: 'fornecedores',
    rota: '/fornecedores',
    codigos: {
      documentoDuplicado: 'SUPPLIER_DOCUMENT_DUPLICATE',
      naoEncontrado: 'SUPPLIER_NOT_FOUND',
      historico: 'SUPPLIER_HAS_HISTORY',
    },
    mensagemDocumentoDuplicado:
      'Já existe um fornecedor com este documento. Ele pode estar inativo; busque por ele e reative.',
    mensagemHistorico:
      'Este fornecedor possui pedidos de compra ou contas a pagar vinculados e não pode ser excluído. Você pode inativá-lo.',
  }),
  hooks: criarHooksDeCadastro({
    recurso: 'fornecedores',
    api: fornecedoresApi,
  }),
})

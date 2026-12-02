import { criarHooksDeCadastro } from '../../shared/lib/hooksDeCadastro.js'
import { criarTextosDeCadastro } from '../../shared/lib/textosDeCadastro.js'
import { clientesApi } from './api/clientesApi.js'

/**
 * Configuração do cadastro de clientes usada pelas telas compartilhadas de
 * pessoa (RF-FE-003): textos, códigos de erro do RF-BE-003 e hooks de dados.
 * Toda escrita invalida as consultas com a chave ["clientes"].
 */
export const CADASTRO_CLIENTES = Object.freeze({
  textos: criarTextosDeCadastro({
    singular: 'cliente',
    plural: 'clientes',
    rota: '/clientes',
    codigos: {
      documentoDuplicado: 'CUSTOMER_DOCUMENT_DUPLICATE',
      naoEncontrado: 'CUSTOMER_NOT_FOUND',
      historico: 'CUSTOMER_HAS_HISTORY',
    },
    mensagemDocumentoDuplicado:
      'Já existe um cliente com este documento. Ele pode estar inativo; busque por ele e reative.',
    mensagemHistorico:
      'Este cliente possui vendas ou ordens de serviço vinculadas e não pode ser excluído. Você pode inativá-lo.',
  }),
  hooks: criarHooksDeCadastro({ recurso: 'clientes', api: clientesApi }),
})

import { criarHooksDeCadastro } from '../../shared/lib/hooksDeCadastro.js'
import { criarTextosDeCadastro } from '../../shared/lib/textosDeCadastro.js'
import { categoriasApi } from './api/categoriasApi.js'
import { itensApi } from './api/itensApi.js'

/**
 * Configuração do catálogo usada pelas telas compartilhadas de cadastro
 * (RF-FE-005, "Telas e rotas" e "Comportamentos e mensagens"): textos, códigos
 * de erro do RF-BE-005 e hooks de dados. Toda escrita invalida as consultas
 * com a chave ["itens-catalogo"].
 */
export const CADASTRO_ITENS = Object.freeze({
  textos: criarTextosDeCadastro({
    singular: 'item',
    plural: 'itens',
    rota: '/catalogo',
    codigos: {
      duplicado: 'ITEM_CODE_DUPLICATE',
      naoEncontrado: 'ITEM_NOT_FOUND',
      historico: 'ITEM_HAS_HISTORY',
    },
    mensagemDuplicado: 'Já existe um item com este código.',
    mensagemHistorico:
      'Este item possui vendas ou compras vinculadas e não pode ser excluído. Você pode inativá-lo.',
    substituicoes: {
      tituloLista: 'Catálogo',
      carregandoLista: 'Carregando o catálogo…',
      falhaLista: 'não foi possível carregar o catálogo.',
      listaVazia:
        'O catálogo está vazio. Cadastre o primeiro produto ou serviço.',
      buscaSemResultado: 'Nenhum item encontrado para os filtros aplicados.',
      rotuloPaginacao: 'Páginas do catálogo',
      voltar: 'Voltar para o catálogo',
      semPermissao: 'Você não tem permissão para alterar o catálogo.',
    },
  }),
  hooks: criarHooksDeCadastro({ recurso: 'itens-catalogo', api: itensApi }),
})

/**
 * Configuração das categorias (RF-FE-005, gestão mínima de categorias). Uma
 * escrita em categorias invalida também os itens, que exibem o nome da
 * categoria, e a lista de categorias ativas do filtro e do formulário
 * ("Pontos de atenção": nada de categoria carregada uma vez e nunca atualizada).
 */
export const CADASTRO_CATEGORIAS = Object.freeze({
  textos: criarTextosDeCadastro({
    singular: 'categoria',
    plural: 'categorias',
    genero: 'feminino',
    rota: '/catalogo/categorias',
    codigos: {
      duplicado: 'CATEGORY_NAME_DUPLICATE',
      naoEncontrado: 'CATEGORY_NOT_FOUND',
      historico: 'CATEGORY_IN_USE',
    },
    mensagemDuplicado: 'Já existe uma categoria com este nome.',
    mensagemHistorico:
      'Esta categoria possui itens vinculados e não pode ser excluída. Você pode inativá-la.',
    substituicoes: {
      voltar: 'Voltar para o catálogo',
    },
  }),
  hooks: criarHooksDeCadastro({
    recurso: 'categorias',
    api: categoriasApi,
    relacionados: ['itens-catalogo'],
  }),
})

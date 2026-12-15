const comMaiuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1)

/**
 * Textos e códigos de erro de um cadastro (clientes, fornecedores, itens do
 * catálogo, categorias), reunidos em um só lugar (RF-FE-003, RF-FE-004 e
 * RF-FE-005, "Comportamentos e mensagens"). As telas compartilhadas
 * (ListaDeCadastro, ModalAcaoDeCadastro, formulários...) nunca escrevem o nome do
 * recurso: tudo vem daqui, então "cliente" nunca aparece na tela de
 * fornecedores. Os textos concordam com o gênero do substantivo ("o item",
 * "a categoria"); `substituicoes` troca textos inteiros quando o requisito pede
 * outra redação (ex.: "O catálogo está vazio...").
 *
 * Decisões de comportamento usam os códigos (`code`), nunca o texto (RNF-FE-14).
 *
 * @param {object} opcoes
 * @param {string} opcoes.singular  ex.: "cliente"
 * @param {string} opcoes.plural  ex.: "clientes"
 * @param {'masculino'|'feminino'} [opcoes.genero='masculino']
 * @param {string} opcoes.rota  ex.: "/clientes"
 * @param {{duplicado?: string, naoEncontrado: string, historico: string}} opcoes.codigos
 * @param {string} [opcoes.mensagemDuplicado]  erro do campo único (documento, código, nome)
 * @param {string} opcoes.mensagemHistorico  exclusão bloqueada por vínculos
 * @param {object} [opcoes.substituicoes]  textos que substituem os gerados
 */
export function criarTextosDeCadastro({
  singular,
  plural,
  genero = 'masculino',
  rota,
  codigos,
  mensagemDuplicado,
  mensagemHistorico,
  substituicoes = {},
}) {
  const feminino = genero === 'feminino'
  /** Escolhe a forma do gênero do recurso. */
  const g = (masculina, femininaForma) => (feminino ? femininaForma : masculina)
  const Singular = comMaiuscula(singular)
  const o = g('o', 'a')
  const os = g('os', 'as')
  const Este = g('Este', 'Esta')
  const Nenhum = g('Nenhum', 'Nenhuma')
  const Novo = g('Novo', 'Nova')
  const encontrado = g('encontrado', 'encontrada')
  const encontrados = g('encontrados', 'encontradas')
  const fim = g('o', 'a') // terminação dos particípios: inativado/inativada

  return Object.freeze({
    singular,
    plural,
    genero,
    rota,
    idPrefixo: singular,
    codigos: Object.freeze({ ...codigos }),

    // Lista
    tituloLista: comMaiuscula(plural),
    botaoNovo: `${Novo} ${singular}`,
    carregandoLista: `Carregando ${plural}…`,
    falhaLista: `não foi possível carregar ${os} ${plural}.`,
    listaVazia: `${Nenhum} ${singular} cadastrad${fim}. Cadastre ${o} primeir${fim} ${singular}.`,
    buscaSemResultado: `${Nenhum} ${singular} ${encontrado} para a busca.`,
    rotuloPaginacao: `Páginas de ${plural}`,
    totalNaLista: (total) =>
      total === 1
        ? `1 ${singular} ${encontrado}`
        : `${total} ${plural} ${encontrados}`,

    // Inativar, reativar e excluir
    tituloInativar: `Inativar ${singular}?`,
    tituloExcluir: `Excluir ${singular}?`,
    botaoInativar: `Inativar ${singular}`,
    botaoExcluir: `Excluir ${singular}`,
    perguntaInativar: `Inativar ${o} ${singular}`,
    perguntaExcluir: `Excluir ${o} ${singular}`,
    efeitoInativar: `${g('Ele', 'Ela')} deixa de aparecer na lista de ativos e nas buscas de outras telas, e pode ser reativad${fim} depois.`,
    historico: mensagemHistorico,
    inativado: `${Singular} inativad${fim}.`,
    reativado: `${Singular} reativad${fim}.`,
    excluido: `${Singular} excluíd${fim}.`,
    naoExisteMais: `${Este} ${singular} não existe mais.`,
    alteradoNaLista: `${Este} ${singular} foi alterad${fim} em outro acesso. A lista foi atualizada; confira e tente novamente.`,
    semPermissao: `Você não tem permissão para alterar ${plural}.`,
    falhaReativar: `Não foi possível reativar ${o} ${singular} agora. Verifique sua conexão e tente novamente.`,

    // Formulário
    tituloNovo: `${Novo} ${singular}`,
    botaoCadastrar: `Cadastrar ${singular}`,
    cadastrado: `${Singular} cadastrad${fim} com sucesso.`,
    tituloEditar: `Editar ${singular}`,
    atualizado: `${Singular} atualizad${fim} com sucesso.`,
    voltar: `Voltar para ${plural}`,
    alteradoNoFormulario: `${Este} ${singular} foi alterad${fim} em outro acesso. Recarregue para ver a versão atual; o que você digitou será descartado.`,
    duplicado: mensagemDuplicado,
    naoEncontrado: `${Singular} não ${encontrado}`,
    naoEncontradoDetalhe: `${comMaiuscula(o)} ${singular} procurad${fim} não existe ou foi excluíd${fim}.`,
    carregandoRegistro: `Carregando ${o} ${singular}…`,
    falhaRegistro: `não foi possível carregar ${o} ${singular}.`,

    // Seletor
    rotuloSeletor: Singular,
    seletorSemResultado: `${Nenhum} ${singular} ${encontrado}`,
    totalNoSeletor: (total) =>
      `${total} ${total === 1 ? `${singular} ${encontrado}` : `${plural} ${encontrados}`}. Use as setas para escolher.`,
    nenhumSelecionado: `${Nenhum} ${singular} selecionad${fim}.`,

    ...substituicoes,
  })
}

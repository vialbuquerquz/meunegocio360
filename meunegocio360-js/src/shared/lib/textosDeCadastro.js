const comMaiuscula = (texto) => texto.charAt(0).toUpperCase() + texto.slice(1)

/**
 * Textos e códigos de erro de um cadastro de pessoas, reunidos em um só lugar
 * (RF-FE-003 e RF-FE-004, "Comportamentos e mensagens"). As telas compartilhadas
 * (ListaDePessoas, FormularioPessoa, ModalAcaoPessoa...) nunca escrevem o nome
 * do recurso: tudo vem daqui, então "cliente" nunca aparece na tela de
 * fornecedores. Os textos assumem substantivo masculino ("o cliente", "o
 * fornecedor"), como os recursos atuais.
 *
 * Decisões de comportamento usam os códigos (`code`), nunca o texto (RNF-FE-14).
 *
 * @param {object} opcoes
 * @param {string} opcoes.singular  ex.: "cliente"
 * @param {string} opcoes.plural  ex.: "clientes"
 * @param {string} opcoes.rota  ex.: "/clientes"
 * @param {{documentoDuplicado: string, naoEncontrado: string, historico: string}} opcoes.codigos
 * @param {string} opcoes.mensagemDocumentoDuplicado
 * @param {string} opcoes.mensagemHistorico
 */
export function criarTextosDeCadastro({
  singular,
  plural,
  rota,
  codigos,
  mensagemDocumentoDuplicado,
  mensagemHistorico,
}) {
  const Singular = comMaiuscula(singular)

  return Object.freeze({
    singular,
    plural,
    rota,
    idPrefixo: singular,
    codigos: Object.freeze({ ...codigos }),

    // Lista
    tituloLista: comMaiuscula(plural),
    botaoNovo: `Novo ${singular}`,
    carregandoLista: `Carregando ${plural}…`,
    falhaLista: `não foi possível carregar os ${plural}.`,
    listaVazia: `Nenhum ${singular} cadastrado. Cadastre o primeiro ${singular}.`,
    buscaSemResultado: `Nenhum ${singular} encontrado para a busca.`,
    rotuloPaginacao: `Páginas de ${plural}`,
    totalNaLista: (total) =>
      total === 1
        ? `1 ${singular} encontrado`
        : `${total} ${plural} encontrados`,

    // Inativar, reativar e excluir
    tituloInativar: `Inativar ${singular}?`,
    tituloExcluir: `Excluir ${singular}?`,
    botaoInativar: `Inativar ${singular}`,
    botaoExcluir: `Excluir ${singular}`,
    perguntaInativar: `Inativar o ${singular}`,
    perguntaExcluir: `Excluir o ${singular}`,
    historico: mensagemHistorico,
    inativado: `${Singular} inativado.`,
    reativado: `${Singular} reativado.`,
    excluido: `${Singular} excluído.`,
    naoExisteMais: `Este ${singular} não existe mais.`,
    alteradoNaLista: `Este ${singular} foi alterado em outro acesso. A lista foi atualizada; confira e tente novamente.`,
    semPermissao: `Você não tem permissão para alterar ${plural}.`,
    falhaReativar: `Não foi possível reativar o ${singular} agora. Verifique sua conexão e tente novamente.`,

    // Formulário
    tituloNovo: `Novo ${singular}`,
    botaoCadastrar: `Cadastrar ${singular}`,
    cadastrado: `${Singular} cadastrado com sucesso.`,
    tituloEditar: `Editar ${singular}`,
    atualizado: `${Singular} atualizado com sucesso.`,
    voltar: `Voltar para ${plural}`,
    alteradoNoFormulario: `Este ${singular} foi alterado em outro acesso. Recarregue para ver a versão atual; o que você digitou será descartado.`,
    documentoDuplicado: mensagemDocumentoDuplicado,
    naoEncontrado: `${Singular} não encontrado`,
    naoEncontradoDetalhe: `O ${singular} procurado não existe ou foi excluído.`,
    carregandoRegistro: `Carregando o ${singular}…`,
    falhaRegistro: `não foi possível carregar o ${singular}.`,

    // Seletor
    rotuloSeletor: Singular,
    seletorSemResultado: `Nenhum ${singular} encontrado`,
    totalNoSeletor: (total) =>
      `${total} ${total === 1 ? `${singular} encontrado` : `${plural} encontrados`}. Use as setas para escolher.`,
    nenhumSelecionado: `Nenhum ${singular} selecionado.`,
  })
}

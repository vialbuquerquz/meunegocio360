"""Tradução dos erros de negócio do catálogo para problem+json (RF-BE-005, tabela "Erros")."""

from meunegocio360_core.catalogo.domain.erros import (
    CategoriaEmUsoError,
    CategoriaInvalidaError,
    CategoriaNaoEncontradaError,
    CodigoDuplicadoError,
    ItemComHistoricoError,
    ItemNaoEncontradoError,
    NomeCategoriaDuplicadoError,
    TipoImutavelError,
)
from meunegocio360_core.shared.erros import Problema, registrar_traducao


def _detalhe_categoria_em_uso(erro: CategoriaEmUsoError) -> str:
    final = "Inative a categoria em vez de excluí-la."
    if erro.quantidade is None:  # corrida detectada só pelo banco
        return f"A categoria possui itens vinculados e não pode ser excluída. {final}"
    itens = "1 item vinculado" if erro.quantidade == 1 else f"{erro.quantidade} itens vinculados"
    return f"A categoria possui {itens} e não pode ser excluída. {final}"


def registrar_traducoes() -> None:
    registrar_traducao(
        ItemNaoEncontradoError,
        lambda _: Problema(
            404,
            "ITEM_NOT_FOUND",
            "Item não encontrado",
            "Item não encontrado.",
            "item-nao-encontrado",
        ),
    )
    registrar_traducao(
        CategoriaNaoEncontradaError,
        lambda _: Problema(
            404,
            "CATEGORY_NOT_FOUND",
            "Categoria não encontrada",
            "Categoria não encontrada.",
            "categoria-nao-encontrada",
        ),
    )
    registrar_traducao(
        CodigoDuplicadoError,
        lambda _: Problema(
            409,
            "ITEM_CODE_DUPLICATE",
            "Código já cadastrado",
            "Já existe um item com este código na empresa.",
            "codigo-de-item-duplicado",
        ),
    )
    registrar_traducao(
        NomeCategoriaDuplicadoError,
        lambda _: Problema(
            409,
            "CATEGORY_NAME_DUPLICATE",
            "Categoria já cadastrada",
            "Já existe uma categoria com este nome (sem considerar maiúsculas e acentos).",
            "nome-de-categoria-duplicado",
        ),
    )
    registrar_traducao(
        TipoImutavelError,
        lambda _: Problema(
            422,
            "ITEM_TYPE_IMMUTABLE",
            "Tipo do item não pode ser alterado",
            "O tipo do item (produto ou serviço) não pode ser alterado depois do cadastro.",
            "tipo-de-item-imutavel",
        ),
    )
    registrar_traducao(
        CategoriaInvalidaError,
        lambda _: Problema(
            422,
            "CATEGORY_INVALID",
            "Categoria inválida",
            "A categoria informada não existe ou está inativa.",
            "categoria-invalida",
        ),
    )
    registrar_traducao(
        CategoriaEmUsoError,
        lambda erro: Problema(
            422,
            "CATEGORY_IN_USE",
            "Categoria em uso",
            _detalhe_categoria_em_uso(erro),
            "categoria-em-uso",
        ),
    )
    registrar_traducao(
        ItemComHistoricoError,
        lambda _: Problema(
            422,
            "ITEM_HAS_HISTORY",
            "Item com histórico",
            "O item possui vendas ou compras vinculadas e não pode ser excluído. Inative o item.",
            "item-com-historico",
        ),
    )

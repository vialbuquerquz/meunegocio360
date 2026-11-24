"""Erros de negócio do catálogo. A tradução para HTTP está em ``catalogo/api/problemas.py``."""

from meunegocio360_core.shared.dominio import ErroDeNegocio


class ItemNaoEncontradoError(ErroDeNegocio):
    """Item inexistente na empresa ativa (``404 ITEM_NOT_FOUND``)."""


class CategoriaNaoEncontradaError(ErroDeNegocio):
    """Categoria inexistente na empresa ativa (``404 CATEGORY_NOT_FOUND``)."""


class CodigoDuplicadoError(ErroDeNegocio):
    """RN-04: código já usado por outro item da empresa."""


class NomeCategoriaDuplicadoError(ErroDeNegocio):
    """RN-06: nome já usado por outra categoria da empresa (sem distinguir caixa e acentos)."""


class TipoImutavelError(ErroDeNegocio):
    """RN-02: o tipo do item não pode ser alterado."""


class CategoriaInvalidaError(ErroDeNegocio):
    """RN-05: categoria inexistente na empresa ativa ou inativa no momento da associação."""


class CategoriaEmUsoError(ErroDeNegocio):
    """RN-06: categoria com itens vinculados não é excluída, só inativada."""

    def __init__(self, quantidade: int | None = None) -> None:
        super().__init__(quantidade)
        self.quantidade = quantidade


class ItemComHistoricoError(ErroDeNegocio):
    """RN-09 e RNF-097: item com venda ou compra vinculada não é excluído, só inativado."""

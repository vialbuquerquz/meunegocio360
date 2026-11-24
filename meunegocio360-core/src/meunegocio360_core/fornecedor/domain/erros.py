"""Erros de negócio do fornecedor. A tradução para HTTP está em ``fornecedor/api/problemas.py``."""

from meunegocio360_core.shared.dominio import ErroDeNegocio


class FornecedorNaoEncontradoError(ErroDeNegocio):
    """Fornecedor inexistente na empresa ativa (``404 SUPPLIER_NOT_FOUND``)."""


class DocumentoDuplicadoError(ErroDeNegocio):
    """RN-02: documento já usado por outro fornecedor da empresa, ativo ou inativo."""


class FornecedorComHistoricoError(ErroDeNegocio):
    """RN-03 e RNF-097: fornecedor com pedido de compra ou conta a pagar não é excluído, só
    inativado."""

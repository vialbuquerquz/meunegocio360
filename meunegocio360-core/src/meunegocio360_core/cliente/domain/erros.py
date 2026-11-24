"""Erros de negócio do cliente. A tradução para HTTP está em ``cliente/api/problemas.py``."""

from meunegocio360_core.shared.dominio import ErroDeNegocio


class ClienteNaoEncontradoError(ErroDeNegocio):
    """Cliente inexistente na empresa ativa (``404 CUSTOMER_NOT_FOUND``)."""


class DocumentoDuplicadoError(ErroDeNegocio):
    """RN-03: documento já usado por outro cliente da empresa, ativo ou inativo."""


class ClienteComHistoricoError(ErroDeNegocio):
    """RN-05 e RNF-097: cliente com venda ou OS vinculada não é excluído, só inativado."""

"""Erros de negócio da venda. A tradução para HTTP está em ``venda/api/problemas.py``."""

from meunegocio360_core.shared.dominio import ErroDeNegocio


class VendaNaoEncontradaError(ErroDeNegocio):
    """Venda inexistente na empresa ativa (``404 SALE_NOT_FOUND``)."""


class ClienteInvalidoError(ErroDeNegocio):
    """RN-02: cliente inexistente na empresa ativa ou inativo (``422 CUSTOMER_INVALID``)."""


class ItemInvalidoError(ErroDeNegocio):
    """RN-02: itens de catálogo inexistentes ou inativos (``422 ITEM_INVALID``).

    ``linhas`` são os índices (a partir de 0) das linhas de ``itens`` com problema.
    """

    def __init__(self, linhas: list[int]) -> None:
        super().__init__(linhas)
        self.linhas = linhas


class LimiteDeTotalExcedidoError(ErroDeNegocio):
    """RN-04: total de um item ou da venda acima de ``9999999999.99``."""


class VendaSemItensError(ErroDeNegocio):
    """RN-07: confirmação sem itens (``422 SALE_WITHOUT_ITEMS``)."""


class VendaComTotalZeroError(ErroDeNegocio):
    """RN-07: confirmação com total zero (``422 SALE_TOTAL_ZERO``)."""


class StatusInvalidoError(ErroDeNegocio):
    """RN-06: operação incompatível com o status da venda (``422 SALE_INVALID_STATUS``)."""


class VendaComContaPagaError(ErroDeNegocio):
    """RN-10: a venda tem conta a receber paga (``422 SALE_HAS_PAID_RECEIVABLES``)."""


class PrimeiroVencimentoInvalidoError(ErroDeNegocio):
    """RN-08: primeiro vencimento anterior à data da venda (``400 VALIDATION_ERROR``)."""


class PeriodoInvalidoError(ErroDeNegocio):
    """Listagem com ``de`` posterior a ``ate`` (``400 VALIDATION_ERROR``)."""

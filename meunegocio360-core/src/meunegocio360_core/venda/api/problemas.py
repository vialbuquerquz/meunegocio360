"""Tradução dos erros de negócio da venda para problem+json (RF-BE-007, tabela "Erros")."""

from meunegocio360_core.shared.erros import Problema, registrar_traducao
from meunegocio360_core.venda.domain.erros import (
    ClienteInvalidoError,
    ItemInvalidoError,
    LimiteDeTotalExcedidoError,
    PeriodoInvalidoError,
    PrimeiroVencimentoInvalidoError,
    StatusInvalidoError,
    VendaComContaPagaError,
    VendaComTotalZeroError,
    VendaNaoEncontradaError,
    VendaSemItensError,
)


def _validacao(campo: str, mensagem: str) -> Problema:
    """Mesmo formato do ``400 VALIDATION_ERROR`` do tratador único (RNF-BE-14)."""
    return Problema(
        400,
        "VALIDATION_ERROR",
        "Dados inválidos",
        "Um ou mais campos são inválidos.",
        "validacao",
        errors=[{"field": campo, "message": mensagem}],
    )


def _item_invalido(erro: ItemInvalidoError) -> Problema:
    return Problema(
        422,
        "ITEM_INVALID",
        "Item inválido",
        "Um ou mais itens não existem no catálogo da empresa ou estão inativos.",
        "item-invalido",
        errors=[
            {"field": f"itens[{linha}].itemCatalogoId", "message": "item inexistente ou inativo"}
            for linha in erro.linhas
        ],
    )


def registrar_traducoes() -> None:
    registrar_traducao(
        VendaNaoEncontradaError,
        lambda _: Problema(
            404,
            "SALE_NOT_FOUND",
            "Venda não encontrada",
            "Venda não encontrada.",
            "venda-nao-encontrada",
        ),
    )
    registrar_traducao(
        ClienteInvalidoError,
        lambda _: Problema(
            422,
            "CUSTOMER_INVALID",
            "Cliente inválido",
            "O cliente informado não existe na empresa ou está inativo.",
            "cliente-invalido",
            errors=[{"field": "clienteId", "message": "cliente inexistente ou inativo"}],
        ),
    )
    registrar_traducao(ItemInvalidoError, _item_invalido)
    registrar_traducao(
        LimiteDeTotalExcedidoError,
        lambda _: Problema(
            422,
            "SALE_TOTAL_LIMIT_EXCEEDED",
            "Total acima do limite",
            "O total de um item ou da venda ultrapassa 9999999999.99.",
            "total-da-venda-acima-do-limite",
        ),
    )
    registrar_traducao(
        VendaSemItensError,
        lambda _: Problema(
            422,
            "SALE_WITHOUT_ITEMS",
            "Venda sem itens",
            "Adicione ao menos um item para confirmar a venda.",
            "venda-sem-itens",
        ),
    )
    registrar_traducao(
        VendaComTotalZeroError,
        lambda _: Problema(
            422,
            "SALE_TOTAL_ZERO",
            "Venda com total zero",
            "Não é possível confirmar uma venda com total zero.",
            "venda-com-total-zero",
        ),
    )
    registrar_traducao(
        StatusInvalidoError,
        lambda _: Problema(
            422,
            "SALE_INVALID_STATUS",
            "Operação incompatível com o status",
            "A operação não é permitida no status atual da venda. Rascunhos podem ser editados, "
            "excluídos e confirmados; vendas confirmadas, apenas canceladas.",
            "status-da-venda-invalido",
        ),
    )
    registrar_traducao(
        VendaComContaPagaError,
        lambda _: Problema(
            422,
            "SALE_HAS_PAID_RECEIVABLES",
            "Venda com conta paga",
            "A venda tem conta a receber paga. Estorne a baixa no financeiro antes de cancelar.",
            "venda-com-conta-paga",
        ),
    )
    registrar_traducao(
        PrimeiroVencimentoInvalidoError,
        lambda _: _validacao("primeiroVencimento", "não pode ser anterior à data da venda"),
    )
    registrar_traducao(
        PeriodoInvalidoError,
        lambda _: _validacao("de", "não pode ser posterior a ate"),
    )

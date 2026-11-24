"""Tradução dos erros de negócio do fornecedor para problem+json (RF-BE-004, tabela "Erros")."""

from meunegocio360_core.fornecedor.domain.erros import (
    DocumentoDuplicadoError,
    FornecedorComHistoricoError,
    FornecedorNaoEncontradoError,
)
from meunegocio360_core.shared.erros import Problema, registrar_traducao


def registrar_traducoes() -> None:
    registrar_traducao(
        FornecedorNaoEncontradoError,
        lambda _: Problema(
            404,
            "SUPPLIER_NOT_FOUND",
            "Fornecedor não encontrado",
            "Fornecedor não encontrado.",
            "fornecedor-nao-encontrado",
        ),
    )
    registrar_traducao(
        DocumentoDuplicadoError,
        lambda _: Problema(
            409,
            "SUPPLIER_DOCUMENT_DUPLICATE",
            "Documento já cadastrado",
            "Já existe um fornecedor com este documento. Ele pode estar inativo: consulte a "
            "listagem com a situação TODOS.",
            "documento-de-fornecedor-duplicado",
        ),
    )
    registrar_traducao(
        FornecedorComHistoricoError,
        lambda _: Problema(
            422,
            "SUPPLIER_HAS_HISTORY",
            "Fornecedor com histórico",
            "O fornecedor possui pedidos de compra ou contas a pagar vinculados e não pode ser "
            "excluído. Inative o fornecedor.",
            "fornecedor-com-historico",
        ),
    )

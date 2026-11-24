"""Tradução dos erros de negócio do cliente para problem+json (RF-BE-003, tabela "Erros")."""

from meunegocio360_core.cliente.domain.erros import (
    ClienteComHistoricoError,
    ClienteNaoEncontradoError,
    DocumentoDuplicadoError,
)
from meunegocio360_core.shared.erros import Problema, registrar_traducao


def registrar_traducoes() -> None:
    registrar_traducao(
        ClienteNaoEncontradoError,
        lambda _: Problema(
            404,
            "CUSTOMER_NOT_FOUND",
            "Cliente não encontrado",
            "Cliente não encontrado.",
            "cliente-nao-encontrado",
        ),
    )
    registrar_traducao(
        DocumentoDuplicadoError,
        lambda _: Problema(
            409,
            "CUSTOMER_DOCUMENT_DUPLICATE",
            "Documento já cadastrado",
            "Já existe um cliente com este documento. Ele pode estar inativo: consulte a "
            "listagem com a situação TODOS.",
            "documento-de-cliente-duplicado",
        ),
    )
    registrar_traducao(
        ClienteComHistoricoError,
        lambda _: Problema(
            422,
            "CUSTOMER_HAS_HISTORY",
            "Cliente com histórico",
            "O cliente possui vendas ou ordens de serviço vinculadas e não pode ser excluído. "
            "Inative o cliente.",
            "cliente-com-historico",
        ),
    )

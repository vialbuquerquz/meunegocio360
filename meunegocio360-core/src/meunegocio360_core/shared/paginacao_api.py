"""Envelope paginado da API (RNF-BE-13): ``{ "content", "page", "size", "totalElements",
"totalPages" }``, em camelCase."""

import math
from typing import Literal

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from meunegocio360_core.shared.paginacao import Pagina

# ``sort`` das listagens de cadastros (RNF-BE-16): só estes campos, com direção opcional.
OrdenacaoPorNomeOuCriacao = Literal[
    "nome", "nome,asc", "nome,desc", "criadoEm", "criadoEm,asc", "criadoEm,desc"
]


class PaginaResponse[T](BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    content: list[T]
    page: int
    size: int
    total_elements: int
    total_pages: int

    @classmethod
    def de(cls, pagina: Pagina[T]) -> "PaginaResponse[T]":
        return cls(
            content=list(pagina.itens),
            page=pagina.pagina,
            size=pagina.tamanho,
            total_elements=pagina.total,
            total_pages=math.ceil(pagina.total / pagina.tamanho) if pagina.tamanho else 0,
        )

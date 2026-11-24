"""Paginação e ordenação das listagens (RNF-BE-13, RNF-BE-16, RNF-054).

Tipos puros (sem HTTP), usados por casos de uso e repositórios; o envelope da API está em
``paginacao_api.py``. Parâmetros ``page`` (a partir de 0), ``size`` (padrão 20, máximo 100) e
``sort``. O ``sort`` de cada listagem aceita somente os campos da sua lista permitida, no
formato ``campo`` ou ``campo,asc|desc``.
"""

from collections.abc import Callable, Sequence
from dataclasses import dataclass
from enum import StrEnum

TAMANHO_PADRAO = 20
TAMANHO_MAXIMO = 100


class Situacao(StrEnum):
    """Filtro ``situacao`` das listagens de cadastros: padrão ``ATIVO`` (RF-BE-003 RN-07)."""

    ATIVO = "ATIVO"
    INATIVO = "INATIVO"
    TODOS = "TODOS"


@dataclass(frozen=True)
class Ordenacao:
    """Campo de ordenação já validado contra a lista permitida da listagem."""

    campo: str
    decrescente: bool = False

    @classmethod
    def de_parametro(cls, valor: str) -> "Ordenacao":
        """Converte ``campo`` ou ``campo,asc|desc`` (o valor já veio de uma lista fechada)."""
        campo, _, direcao = valor.partition(",")
        return cls(campo=campo, decrescente=direcao == "desc")


@dataclass(frozen=True)
class Paginacao:
    pagina: int = 0
    tamanho: int = TAMANHO_PADRAO

    @property
    def deslocamento(self) -> int:
        return self.pagina * self.tamanho


@dataclass(frozen=True)
class Pagina[T]:
    """Resultado de uma listagem paginada na camada de aplicação."""

    itens: Sequence[T]
    pagina: int
    tamanho: int
    total: int

    def mapear[R](self, conversor: Callable[[T], R]) -> "Pagina[R]":
        return Pagina([conversor(i) for i in self.itens], self.pagina, self.tamanho, self.total)

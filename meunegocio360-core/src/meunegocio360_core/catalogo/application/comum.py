"""Tipos compartilhados pelos casos de uso do catálogo."""

import uuid
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from types import TracebackType
from typing import Protocol, Self

from meunegocio360_core.catalogo.domain.catalogo import Categoria, ItemCatalogo, TipoItem
from meunegocio360_core.catalogo.domain.portas import RepositorioDeCategorias, RepositorioDeItens


class UnidadeDeTrabalho(Protocol):
    """Fronteira transacional (RNF-BE-04): sem ``commit()``, tudo é desfeito ao sair do ``with``.

    O ``commit()`` traduz violações do banco para erros de negócio (RNF-BE-15).
    """

    categorias: RepositorioDeCategorias
    itens: RepositorioDeItens

    def __enter__(self) -> Self: ...

    def __exit__(
        self,
        tipo: type[BaseException] | None,
        erro: BaseException | None,
        rastro: TracebackType | None,
    ) -> None: ...

    def commit(self) -> None: ...


FabricaDeUnidadeDeTrabalho = Callable[[], UnidadeDeTrabalho]


class ProvedorDeEmpresaAtiva(Protocol):
    """O ``EmpresaAtiva`` público da feature empresa (RNF-096); lança ``COMPANY_NOT_ACTIVE``."""

    def obter_id(self) -> uuid.UUID: ...


@dataclass(frozen=True)
class CategoriaResumo:
    id: uuid.UUID
    nome: str
    ativo: bool
    criado_em: datetime
    atualizado_em: datetime
    versao: int

    @classmethod
    def de(cls, categoria: Categoria) -> "CategoriaResumo":
        return cls(
            id=categoria.id,
            nome=categoria.nome,
            ativo=categoria.ativo,
            criado_em=categoria.criado_em,
            atualizado_em=categoria.atualizado_em,
            versao=categoria.versao,
        )


@dataclass(frozen=True)
class ItemResumo:
    """O que a API devolve: sem ``estoque_minimo`` (RN-07) e com a categoria resumida."""

    id: uuid.UUID
    tipo: TipoItem
    codigo: str | None
    nome: str
    descricao: str | None
    unidade: str
    preco: Decimal
    categoria_id: uuid.UUID | None
    categoria_nome: str | None
    ativo: bool
    criado_em: datetime
    atualizado_em: datetime
    versao: int

    @classmethod
    def de(cls, item: ItemCatalogo) -> "ItemResumo":
        categoria = item.categoria
        return cls(
            id=item.id,
            tipo=item.tipo,
            codigo=item.codigo,
            nome=item.nome,
            descricao=item.descricao,
            unidade=item.unidade,
            preco=item.preco,
            categoria_id=categoria.id if categoria else None,
            categoria_nome=categoria.nome if categoria else None,
            ativo=item.ativo,
            criado_em=item.criado_em,
            atualizado_em=item.atualizado_em,
            versao=item.versao,
        )

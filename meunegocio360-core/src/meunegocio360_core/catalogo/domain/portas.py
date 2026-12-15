"""Interfaces que os casos de uso esperam; ``infra`` e outros requisitos as implementam."""

import uuid
from collections.abc import Sequence
from dataclasses import dataclass, field
from typing import Protocol

from meunegocio360_core.catalogo.domain.catalogo import Categoria, ItemCatalogo, TipoItem
from meunegocio360_core.shared.paginacao import Ordenacao, Paginacao, Situacao


@dataclass(frozen=True)
class FiltroDeCategorias:
    q: str | None = None
    situacao: Situacao = Situacao.ATIVO
    paginacao: Paginacao = field(default_factory=Paginacao)
    ordenacao: Ordenacao = field(default_factory=lambda: Ordenacao("nome"))


@dataclass(frozen=True)
class FiltroDeItens:
    """Filtros combinados com E (contrato do ``GET /itens-catalogo``)."""

    q: str | None = None
    tipo: TipoItem | None = None
    categoria_id: uuid.UUID | None = None
    situacao: Situacao = Situacao.ATIVO
    paginacao: Paginacao = field(default_factory=Paginacao)
    ordenacao: Ordenacao = field(default_factory=lambda: Ordenacao("nome"))


class RepositorioDeCategorias(Protocol):
    """Toda operação recebe o ``empresa_id`` (RN-01)."""

    def listar(
        self, empresa_id: uuid.UUID, filtro: FiltroDeCategorias
    ) -> tuple[Sequence[Categoria], int]: ...

    def buscar_para_atualizacao(
        self, empresa_id: uuid.UUID, categoria_id: uuid.UUID
    ) -> Categoria | None:
        """Busca e bloqueia a linha (``FOR UPDATE``) durante a alteração."""
        ...

    def buscar_para_associacao(
        self, empresa_id: uuid.UUID, categoria_id: uuid.UUID
    ) -> Categoria | None:
        """Busca com bloqueio compartilhado (``FOR SHARE``): ninguém inativa ou exclui a
        categoria até o fim da transação que a associa a um item (RN-05)."""
        ...

    def existe_nome(
        self, empresa_id: uuid.UUID, nome: str, *, exceto_id: uuid.UUID | None = None
    ) -> bool:
        """Comparação sem distinguir maiúsculas e acentos (RN-06)."""
        ...

    def contar_itens(self, empresa_id: uuid.UUID, categoria_id: uuid.UUID) -> int:
        """Itens (ativos e inativos) que usam a categoria."""
        ...

    def adicionar(self, categoria: Categoria) -> None: ...

    def remover(self, categoria: Categoria) -> None: ...


class RepositorioDeItens(Protocol):
    """Toda operação recebe o ``empresa_id`` (RN-01)."""

    def listar(
        self, empresa_id: uuid.UUID, filtro: FiltroDeItens
    ) -> tuple[Sequence[ItemCatalogo], int]: ...

    def buscar(self, empresa_id: uuid.UUID, item_id: uuid.UUID) -> ItemCatalogo | None: ...

    def buscar_para_atualizacao(
        self, empresa_id: uuid.UUID, item_id: uuid.UUID
    ) -> ItemCatalogo | None: ...

    def existe_codigo(
        self, empresa_id: uuid.UUID, codigo: str, *, exceto_id: uuid.UUID | None = None
    ) -> bool: ...

    def adicionar(self, item: ItemCatalogo) -> None: ...

    def remover(self, item: ItemCatalogo) -> None: ...

    def buscar_por_ids(
        self, empresa_id: uuid.UUID, ids: Sequence[uuid.UUID]
    ) -> Sequence[ItemCatalogo]:
        """Itens (ativos e inativos) da empresa com os ``ids`` pedidos, em qualquer ordem."""
        ...


class VerificadorVinculoItem(Protocol):
    """Ponto de extensão da RN-09: diz se o item tem vínculos (vendas, compras...).

    Nesta fase não há implementações. Cada requisito que criar um vínculo registra a sua no
    módulo do catálogo (``ModuloCatalogo.registrar_verificador_de_vinculo``), sem alterar esta
    feature. Vínculos de outro serviço (compras, no Suprimentos) são consultados pela API desse
    serviço (RNF-092), nunca por consulta direta às suas tabelas (RNF-BE-05, RNF-090).
    """

    def possui_vinculo(self, empresa_id: uuid.UUID, item_id: uuid.UUID) -> bool: ...

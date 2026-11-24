"""Entidades do catálogo (RF-BE-005): categorias e itens (produtos e serviços).

Produtos e serviços coexistem num único catálogo, distinguidos pelo ``tipo`` (RN-02). O campo
``estoque_minimo`` existe só no banco (RN-07): a entidade não o conhece nesta fase.
"""

import uuid
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from enum import StrEnum

from meunegocio360_core.catalogo.domain.erros import TipoImutavelError
from meunegocio360_core.shared.dominio import VersaoDesatualizadaError


class TipoItem(StrEnum):
    PRODUTO = "PRODUTO"
    SERVICO = "SERVICO"


# RN-04: unidade padrão de cada tipo, quando não informada.
UNIDADE_PADRAO = {TipoItem.PRODUTO: "UN", TipoItem.SERVICO: "H"}


class _Versionado:
    # Atribuída pelo mapeamento (controle otimista, RNF-BE-22): 0 na criação.
    versao: int
    ativo: bool
    atualizado_em: datetime

    def conferir_versao(self, versao: int) -> None:
        """RN-10 e RNF-BE-28: a alteração só vale sobre a versão lida por quem a envia."""
        if versao != self.versao:
            raise VersaoDesatualizadaError

    def alterar_situacao(self, ativo: bool, agora: datetime) -> None:
        self.ativo = ativo
        self.atualizado_em = agora


class Categoria(_Versionado):
    def __init__(
        self, *, id: uuid.UUID, empresa_id: uuid.UUID, nome: str, criado_em: datetime
    ) -> None:
        self.id = id
        self.empresa_id = empresa_id
        self.nome = nome
        self.ativo = True
        self.criado_em = criado_em
        self.atualizado_em = criado_em

    @classmethod
    def cadastrar(cls, empresa_id: uuid.UUID, nome: str, agora: datetime) -> "Categoria":
        return cls(id=uuid.uuid4(), empresa_id=empresa_id, nome=nome, criado_em=agora)

    def renomear(self, nome: str, agora: datetime) -> None:
        self.nome = nome
        self.atualizado_em = agora

    def __repr__(self) -> str:
        return f"Categoria(id={self.id}, ativo={self.ativo})"


@dataclass(frozen=True)
class DadosDoItem:
    """Campos editáveis, já validados pela camada ``api`` (RN-03, RN-04).

    ``unidade`` ``None`` significa "não informada": recebe o padrão do tipo.
    """

    tipo: TipoItem
    nome: str
    preco: Decimal
    codigo: str | None = None
    descricao: str | None = None
    unidade: str | None = None
    categoria_id: uuid.UUID | None = None

    @property
    def unidade_efetiva(self) -> str:
        return self.unidade or UNIDADE_PADRAO[self.tipo]


class ItemCatalogo(_Versionado):
    categoria: Categoria | None

    def __init__(
        self,
        *,
        id: uuid.UUID,
        empresa_id: uuid.UUID,
        dados: DadosDoItem,
        categoria: Categoria | None,
        criado_em: datetime,
    ) -> None:
        self.id = id
        self.empresa_id = empresa_id
        self.tipo = dados.tipo
        self._aplicar(dados, categoria)
        self.ativo = True
        self.criado_em = criado_em
        self.atualizado_em = criado_em

    @classmethod
    def cadastrar(
        cls,
        empresa_id: uuid.UUID,
        dados: DadosDoItem,
        categoria: Categoria | None,
        agora: datetime,
    ) -> "ItemCatalogo":
        """RN-01: pertence à empresa ativa. Nasce ativo."""
        return cls(
            id=uuid.uuid4(),
            empresa_id=empresa_id,
            dados=dados,
            categoria=categoria,
            criado_em=agora,
        )

    def alterar(self, dados: DadosDoItem, categoria: Categoria | None, agora: datetime) -> None:
        """RN-02: o tipo não muda depois da criação (consistência de vendas e estoque)."""
        if dados.tipo != self.tipo:
            raise TipoImutavelError
        self._aplicar(dados, categoria)
        self.atualizado_em = agora

    def _aplicar(self, dados: DadosDoItem, categoria: Categoria | None) -> None:
        self.codigo = dados.codigo
        self.nome = dados.nome
        self.descricao = dados.descricao
        self.unidade = dados.unidade_efetiva
        self.preco = dados.preco
        self.categoria = categoria

    def __repr__(self) -> str:
        return f"ItemCatalogo(id={self.id}, tipo={self.tipo}, ativo={self.ativo})"

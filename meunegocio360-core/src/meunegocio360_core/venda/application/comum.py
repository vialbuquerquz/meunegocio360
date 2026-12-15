"""Tipos compartilhados pelos casos de uso da venda.

A venda precisa de dados de outras features (empresa ativa e fuso, clientes, itens de catálogo e
nomes de usuários). Ela os obtém pelas consultas públicas dessas features, declaradas aqui como
protocolos: esta feature não importa nada de outra (RNF-BE-05), e é a aplicação (``main.py``)
que liga cada protocolo à consulta pública correspondente.
"""

import uuid
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal
from types import TracebackType
from typing import Protocol, Self

from meunegocio360_core.venda.domain.portas import (
    ContaDaVenda,
    Numeracao,
    RepositorioDeVendas,
    TrilhaDeAuditoria,
)
from meunegocio360_core.venda.domain.venda import ItemVenda, StatusVenda

# =========================================================================== transação


class UnidadeDeTrabalho(Protocol):
    """Fronteira transacional (RNF-BE-04): sem ``commit()``, tudo é desfeito ao sair do ``with``.

    ``transacao`` é repassada às implementações de ``ContasReceberDaVenda`` para que gravem na
    mesma transação da venda.
    """

    vendas: RepositorioDeVendas
    auditoria: TrilhaDeAuditoria
    numeracao: Numeracao
    transacao: object

    def __enter__(self) -> Self: ...

    def __exit__(
        self,
        tipo: type[BaseException] | None,
        erro: BaseException | None,
        rastro: TracebackType | None,
    ) -> None: ...

    def commit(self) -> None: ...


FabricaDeUnidadeDeTrabalho = Callable[[], UnidadeDeTrabalho]

# =========================================================================== outras features


class ProvedorDeEmpresaAtiva(Protocol):
    """O ``EmpresaAtiva`` público da feature empresa (RNF-096); lança ``COMPANY_NOT_ACTIVE``."""

    def obter_id(self) -> uuid.UUID: ...

    def obter_fuso_horario(self) -> str:
        """Fuso IANA da empresa: define o "hoje" das datas de negócio (RF-BE-002, RN-05)."""
        ...


class ClienteConsultado(Protocol):
    @property
    def id(self) -> uuid.UUID: ...
    @property
    def nome(self) -> str: ...
    @property
    def documento(self) -> str: ...
    @property
    def ativo(self) -> bool: ...


class ConsultaDeClientes(Protocol):
    """Consulta pública da feature cliente (``ModuloCliente.consulta``)."""

    def por_ids(
        self, empresa_id: uuid.UUID, ids: Sequence[uuid.UUID]
    ) -> Sequence[ClienteConsultado]: ...

    def ids_por_nome(self, empresa_id: uuid.UUID, q: str) -> Sequence[uuid.UUID]: ...


class ItemConsultado(Protocol):
    @property
    def id(self) -> uuid.UUID: ...
    @property
    def codigo(self) -> str | None: ...
    @property
    def nome(self) -> str: ...
    @property
    def tipo(self) -> str: ...
    @property
    def unidade(self) -> str: ...
    @property
    def preco(self) -> Decimal: ...
    @property
    def ativo(self) -> bool: ...


class ConsultaDeItens(Protocol):
    """Consulta pública da feature catálogo (``ModuloCatalogo.consulta``)."""

    def por_ids(
        self, empresa_id: uuid.UUID, ids: Sequence[uuid.UUID]
    ) -> Sequence[ItemConsultado]: ...


class ConsultaDeUsuarios(Protocol):
    """Consulta pública da feature auth (``ModuloAuth.consulta_de_usuarios``)."""

    def nomes(self, ids: Sequence[uuid.UUID]) -> dict[uuid.UUID, str]: ...


# =========================================================================== entrada


@dataclass(frozen=True)
class LinhaPedida:
    """Linha recebida da API, já validada quanto ao formato (RN-03)."""

    item_catalogo_id: uuid.UUID
    quantidade: Decimal
    preco_unitario: Decimal | None = None


@dataclass(frozen=True)
class DadosDaVenda:
    """Corpo de ``POST``/``PUT``. ``data_venda`` ``None`` = hoje no fuso da empresa."""

    cliente_id: uuid.UUID
    data_venda: date | None
    observacao: str | None
    itens: Sequence[LinhaPedida]


# =========================================================================== saída


@dataclass(frozen=True)
class ClienteDaVenda:
    id: uuid.UUID
    nome: str
    documento: str


@dataclass(frozen=True)
class UsuarioDaVenda:
    id: uuid.UUID
    nome: str


@dataclass(frozen=True)
class ItemDaVendaResumo:
    id: uuid.UUID
    item_catalogo_id: uuid.UUID
    codigo: str | None
    nome: str
    tipo: str
    unidade: str
    quantidade: Decimal
    preco_unitario: Decimal
    total: Decimal

    @classmethod
    def de(cls, item: ItemVenda) -> "ItemDaVendaResumo":
        return cls(
            id=item.id,
            item_catalogo_id=item.item_catalogo_id,
            codigo=item.codigo,
            nome=item.nome,
            tipo=item.tipo,
            unidade=item.unidade,
            quantidade=item.quantidade,
            preco_unitario=item.preco_unitario,
            total=item.total,
        )


@dataclass(frozen=True)
class EventoDoHistorico:
    acao: str
    usuario: str
    ocorrido_em: datetime
    detalhe: str | None


@dataclass(frozen=True)
class VendaResumo:
    """Linha da listagem: sem itens, histórico e contas."""

    id: uuid.UUID
    numero: int | None
    status: StatusVenda
    cliente: ClienteDaVenda
    data_venda: date
    total: Decimal
    quantidade_itens: int
    criado_em: datetime
    atualizado_em: datetime
    versao: int


@dataclass(frozen=True)
class VendaDetalhe:
    """O que a API devolve; a entidade nunca sai da camada de aplicação (RNF-BE-02)."""

    id: uuid.UUID
    numero: int | None
    status: StatusVenda
    cliente: ClienteDaVenda
    data_venda: date
    observacao: str | None
    itens: Sequence[ItemDaVendaResumo]
    total: Decimal
    confirmada_em: datetime | None
    confirmada_por: UsuarioDaVenda | None
    cancelada_em: datetime | None
    cancelada_por: UsuarioDaVenda | None
    motivo_cancelamento: str | None
    contas_receber: Sequence[ContaDaVenda]
    historico: Sequence[EventoDoHistorico]
    criado_em: datetime
    atualizado_em: datetime
    versao: int

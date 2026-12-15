"""Tabelas ``venda`` e ``item_venda`` e o mapeamento imperativo das entidades.

As tabelas espelham a migration ``0008`` (RNF-BE-22, RNF-BE-23, RNF-BE-26); servem ao
SQLAlchemy e ao ``alembic check``, nunca para criar o schema. ``registro_auditoria`` e
``contador_numeracao`` são transversais e ficam em ``shared``.
"""

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    Column,
    Date,
    Enum,
    ForeignKeyConstraint,
    Index,
    Integer,
    Numeric,
    SmallInteger,
    String,
    Table,
    UniqueConstraint,
    Uuid,
    text,
)
from sqlalchemy.orm import relationship
from sqlalchemy.types import TIMESTAMP

from meunegocio360_core.shared.banco import mapeador, metadata, proxima_versao
from meunegocio360_core.venda.domain.venda import ItemVenda, StatusVenda, Venda

UK_VENDA_NUMERO = "uk_venda_empresa_numero"


def _instante(nome: str, *, nullable: bool = False) -> Column:
    return Column(nome, TIMESTAMP(timezone=True), nullable=nullable)


tabela_venda = Table(
    "venda",
    metadata,
    Column("id", Uuid, primary_key=True),
    Column("empresa_id", Uuid, nullable=False),
    Column("cliente_id", Uuid, nullable=False),
    # NULL até a confirmação; o PostgreSQL aceita vários NULL no UNIQUE (RN-09).
    Column("numero", Integer, nullable=True),
    Column(
        "status",
        Enum(StatusVenda, native_enum=False, create_constraint=False, length=10),
        nullable=False,
    ),
    Column("data_venda", Date, nullable=False),
    Column("observacao", String(500), nullable=True),
    Column("total", Numeric(12, 2, asdecimal=True), nullable=False, server_default=text("0")),
    _instante("confirmada_em", nullable=True),
    Column("confirmada_por", Uuid, nullable=True),
    _instante("cancelada_em", nullable=True),
    Column("cancelada_por", Uuid, nullable=True),
    Column("motivo_cancelamento", String(300), nullable=True),
    _instante("criado_em"),
    _instante("atualizado_em"),
    Column("versao", BigInteger, nullable=False),
    ForeignKeyConstraint(["empresa_id"], ["empresa.id"], name="fk_venda_empresa"),
    ForeignKeyConstraint(["cliente_id"], ["cliente.id"], name="fk_venda_cliente"),
    ForeignKeyConstraint(["confirmada_por"], ["usuario.id"], name="fk_venda_confirmada_por"),
    ForeignKeyConstraint(["cancelada_por"], ["usuario.id"], name="fk_venda_cancelada_por"),
    UniqueConstraint("empresa_id", "numero", name=UK_VENDA_NUMERO),
    CheckConstraint("status IN ('RASCUNHO', 'CONFIRMADA', 'CANCELADA')", name="status_valido"),
    CheckConstraint("total >= 0", name="total_nao_negativo"),
    CheckConstraint(
        "status = 'RASCUNHO' OR (numero IS NOT NULL AND confirmada_em IS NOT NULL "
        "AND confirmada_por IS NOT NULL)",
        name="confirmacao_coerente",
    ),
    CheckConstraint(
        "status <> 'CANCELADA' OR (cancelada_em IS NOT NULL AND cancelada_por IS NOT NULL "
        "AND motivo_cancelamento IS NOT NULL)",
        name="cancelamento_coerente",
    ),
    Index("idx_venda_empresa_status_data", "empresa_id", "status", "data_venda"),
    Index("idx_venda_empresa_cliente", "empresa_id", "cliente_id"),
    Index("idx_venda_empresa_data", "empresa_id", "data_venda"),
    Index("idx_venda_cliente", "cliente_id"),
)

tabela_item_venda = Table(
    "item_venda",
    metadata,
    Column("id", Uuid, primary_key=True),
    Column("empresa_id", Uuid, nullable=False),
    Column("venda_id", Uuid, nullable=False),
    Column("item_catalogo_id", Uuid, nullable=False),
    Column("ordem", SmallInteger, nullable=False),
    # Snapshot do catálogo no momento da inclusão (RN-05).
    Column("codigo", String(40), nullable=True),
    Column("nome", String(150), nullable=False),
    Column("tipo", String(10), nullable=False),
    Column("unidade", String(6), nullable=False),
    Column("quantidade", Numeric(9, 3, asdecimal=True), nullable=False),
    Column("preco_unitario", Numeric(12, 2, asdecimal=True), nullable=False),
    Column("total", Numeric(12, 2, asdecimal=True), nullable=False),
    _instante("criado_em"),
    _instante("atualizado_em"),
    Column("versao", BigInteger, nullable=False),
    ForeignKeyConstraint(["empresa_id"], ["empresa.id"], name="fk_item_venda_empresa"),
    # Só rascunhos são excluídos: a cascata nunca apaga itens de venda confirmada (RN-06).
    ForeignKeyConstraint(
        ["venda_id"], ["venda.id"], name="fk_item_venda_venda", ondelete="CASCADE"
    ),
    ForeignKeyConstraint(
        ["item_catalogo_id"], ["item_catalogo.id"], name="fk_item_venda_item_catalogo"
    ),
    CheckConstraint("quantidade > 0", name="quantidade_positiva"),
    CheckConstraint("preco_unitario >= 0", name="preco_nao_negativo"),
    CheckConstraint("total >= 0", name="total_nao_negativo"),
    Index("idx_item_venda_venda", "venda_id"),
    Index("idx_item_venda_item_catalogo", "item_catalogo_id"),
)

_mapeado = False


def mapear() -> None:
    """Liga as classes de domínio às tabelas (idempotente)."""
    global _mapeado
    if _mapeado:
        return
    mapeador.map_imperatively(
        ItemVenda,
        tabela_item_venda,
        version_id_col=tabela_item_venda.c.versao,
        version_id_generator=proxima_versao,
    )
    mapeador.map_imperatively(
        Venda,
        tabela_venda,
        version_id_col=tabela_venda.c.versao,
        version_id_generator=proxima_versao,
        properties={
            # Os itens pertencem à venda: substituídos no PUT (delete-orphan) e excluídos
            # junto com o rascunho, pelo ON DELETE CASCADE do banco (passive_deletes).
            "itens": relationship(
                ItemVenda,
                order_by=tabela_item_venda.c.ordem,
                cascade="all, delete-orphan",
                passive_deletes=True,
                lazy="selectin",
            ),
        },
    )
    _mapeado = True

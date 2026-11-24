"""Tabelas ``categoria`` e ``item_catalogo`` e o mapeamento imperativo das entidades.

As tabelas espelham a migration ``0007`` (RNF-BE-22, RNF-BE-23, RNF-BE-26); servem ao
SQLAlchemy e ao ``alembic check``, nunca para criar o schema.
"""

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    Column,
    Enum,
    ForeignKeyConstraint,
    Index,
    Numeric,
    String,
    Table,
    UniqueConstraint,
    Uuid,
    text,
)
from sqlalchemy.orm import relationship
from sqlalchemy.types import TIMESTAMP

from meunegocio360_core.catalogo.domain.catalogo import Categoria, ItemCatalogo, TipoItem
from meunegocio360_core.shared.banco import COLLATION_CI_AI, mapeador, metadata, proxima_versao

# Nomes definidos pelo RF-BE-005 ("Modelo de dados").
UK_CATEGORIA_NOME = "uk_categoria_empresa_nome"
UK_ITEM_CODIGO = "uk_item_catalogo_empresa_codigo"
FK_ITEM_CATEGORIA = "fk_item_catalogo_categoria"

tabela_categoria = Table(
    "categoria",
    metadata,
    Column("id", Uuid, primary_key=True),
    Column("empresa_id", Uuid, nullable=False),
    # ci_ai: "informatica" e "Informática" são o mesmo nome na unicidade (RN-06).
    Column("nome", String(80, collation=COLLATION_CI_AI), nullable=False),
    Column("ativo", Boolean, nullable=False, server_default=text("true")),
    Column("criado_em", TIMESTAMP(timezone=True), nullable=False),
    Column("atualizado_em", TIMESTAMP(timezone=True), nullable=False),
    Column("versao", BigInteger, nullable=False),
    ForeignKeyConstraint(["empresa_id"], ["empresa.id"], name="fk_categoria_empresa"),
    UniqueConstraint("empresa_id", "nome", name=UK_CATEGORIA_NOME),
)

tabela_item = Table(
    "item_catalogo",
    metadata,
    Column("id", Uuid, primary_key=True),
    Column("empresa_id", Uuid, nullable=False),
    Column("categoria_id", Uuid, nullable=True),
    Column(
        "tipo",
        Enum(TipoItem, native_enum=False, create_constraint=False, length=10),
        nullable=False,
    ),
    Column("codigo", String(40), nullable=True),
    Column("nome", String(150, collation=COLLATION_CI_AI), nullable=False),
    Column("descricao", String(500), nullable=True),
    Column("unidade", String(6), nullable=False),
    Column("preco", Numeric(12, 2, asdecimal=True), nullable=False),
    # RN-07: existe no banco para o Suprimentos; nenhuma entidade ou DTO o usa nesta fase.
    Column("estoque_minimo", Numeric(15, 3), nullable=False, server_default=text("0")),
    Column("ativo", Boolean, nullable=False, server_default=text("true")),
    Column("criado_em", TIMESTAMP(timezone=True), nullable=False),
    Column("atualizado_em", TIMESTAMP(timezone=True), nullable=False),
    Column("versao", BigInteger, nullable=False),
    ForeignKeyConstraint(["empresa_id"], ["empresa.id"], name="fk_item_catalogo_empresa"),
    # Sem ON DELETE CASCADE: excluir categoria em uso é recusado (RN-06).
    ForeignKeyConstraint(["categoria_id"], ["categoria.id"], name=FK_ITEM_CATEGORIA),
    # NULLS DISTINCT (padrão): vários itens sem código são permitidos.
    UniqueConstraint("empresa_id", "codigo", name=UK_ITEM_CODIGO),
    CheckConstraint("tipo IN ('PRODUTO', 'SERVICO')", name="tipo_valido"),
    CheckConstraint("preco >= 0", name="preco_nao_negativo"),
    CheckConstraint("estoque_minimo >= 0", name="estoque_minimo_nao_negativo"),
    Index("idx_item_catalogo_empresa_tipo_ativo", "empresa_id", "tipo", "ativo"),
    Index("idx_item_catalogo_empresa_nome", "empresa_id", "nome"),
    Index("idx_item_catalogo_categoria", "categoria_id"),
)

_mapeado = False


def mapear() -> None:
    """Liga as classes de domínio às tabelas (idempotente)."""
    global _mapeado
    if _mapeado:
        return
    mapeador.map_imperatively(
        Categoria,
        tabela_categoria,
        version_id_col=tabela_categoria.c.versao,
        version_id_generator=proxima_versao,
    )
    mapeador.map_imperatively(
        ItemCatalogo,
        tabela_item,
        version_id_col=tabela_item.c.versao,
        version_id_generator=proxima_versao,
        # A categoria vem junto (JOIN) para a resposta trazer {id, nome} atuais.
        properties={"categoria": relationship(Categoria, lazy="joined")},
        # RN-07: o INSERT omite a coluna e o banco aplica o padrão 0.
        exclude_properties=["estoque_minimo"],
    )
    _mapeado = True

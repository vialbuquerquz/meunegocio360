"""Tabela ``fornecedor`` e mapeamento imperativo da entidade de domínio.

A tabela espelha a migration ``0006`` (RNF-BE-22, RNF-BE-23, RNF-BE-26); ela serve ao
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
    String,
    Table,
    UniqueConstraint,
    Uuid,
    text,
)
from sqlalchemy.types import TIMESTAMP

from meunegocio360_core.fornecedor.domain.fornecedor import Fornecedor
from meunegocio360_core.shared.banco import COLLATION_CI_AI, mapeador, metadata, proxima_versao
from meunegocio360_core.shared.dominio import TipoPessoa

# Nomes definidos pelo RF-BE-004 ("Modelo de dados").
UK_EMPRESA_DOCUMENTO = "uk_fornecedor_empresa_documento"

tabela_fornecedor = Table(
    "fornecedor",
    metadata,
    Column("id", Uuid, primary_key=True),
    Column("empresa_id", Uuid, nullable=False),
    Column(
        "tipo_pessoa",
        Enum(TipoPessoa, native_enum=False, create_constraint=False, length=10),
        nullable=False,
    ),
    Column("nome", String(150, collation=COLLATION_CI_AI), nullable=False),
    Column("documento", String(14), nullable=False),
    Column("email", String(160), nullable=True),
    Column("telefone", String(11), nullable=True),
    Column("ativo", Boolean, nullable=False, server_default=text("true")),
    Column("criado_em", TIMESTAMP(timezone=True), nullable=False),
    Column("atualizado_em", TIMESTAMP(timezone=True), nullable=False),
    Column("versao", BigInteger, nullable=False),
    ForeignKeyConstraint(["empresa_id"], ["empresa.id"], name="fk_fornecedor_empresa"),
    UniqueConstraint("empresa_id", "documento", name=UK_EMPRESA_DOCUMENTO),
    CheckConstraint("tipo_pessoa IN ('FISICA', 'JURIDICA')", name="tipo_pessoa_valido"),
    # RN-01 também no banco: só dígitos, com o tamanho do tipo de pessoa.
    CheckConstraint(
        "(tipo_pessoa = 'FISICA' AND documento ~ '^[0-9]{11}$') OR "
        "(tipo_pessoa = 'JURIDICA' AND documento ~ '^[0-9]{14}$')",
        name="documento_por_tipo",
    ),
    CheckConstraint("telefone ~ '^[0-9]{10,11}$'", name="telefone_digitos"),
    Index("idx_fornecedor_empresa_nome", "empresa_id", "nome"),
    Index("idx_fornecedor_empresa_ativo", "empresa_id", "ativo"),
)

_mapeado = False


def mapear() -> None:
    """Liga a classe de domínio à tabela (idempotente)."""
    global _mapeado
    if _mapeado:
        return
    mapeador.map_imperatively(
        Fornecedor,
        tabela_fornecedor,
        version_id_col=tabela_fornecedor.c.versao,
        version_id_generator=proxima_versao,
    )
    _mapeado = True

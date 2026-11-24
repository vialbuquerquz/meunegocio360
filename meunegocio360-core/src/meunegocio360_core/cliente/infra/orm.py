"""Tabela ``cliente`` e mapeamento imperativo da entidade de domínio.

A tabela espelha a migration ``0005`` (RNF-BE-22, RNF-BE-23, RNF-BE-26); ela serve ao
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

from meunegocio360_core.cliente.domain.cliente import Cliente, TipoPessoa
from meunegocio360_core.shared.banco import mapeador, metadata

# Collation ICU sem distinção de maiúsculas e acentos, criada pela migration 0005 (RNF-BE-26).
COLLATION_CI_AI = "ci_ai"

# Nomes definidos pelo RF-BE-003 ("Modelo de dados").
UK_EMPRESA_DOCUMENTO = "uk_cliente_empresa_documento"

tabela_cliente = Table(
    "cliente",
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
    ForeignKeyConstraint(["empresa_id"], ["empresa.id"], name="fk_cliente_empresa"),
    UniqueConstraint("empresa_id", "documento", name=UK_EMPRESA_DOCUMENTO),
    CheckConstraint("tipo_pessoa IN ('FISICA', 'JURIDICA')", name="tipo_pessoa_valido"),
    # RN-02 também no banco: só dígitos, com o tamanho do tipo de pessoa.
    CheckConstraint(
        "(tipo_pessoa = 'FISICA' AND documento ~ '^[0-9]{11}$') OR "
        "(tipo_pessoa = 'JURIDICA' AND documento ~ '^[0-9]{14}$')",
        name="documento_por_tipo",
    ),
    CheckConstraint("telefone ~ '^[0-9]{10,11}$'", name="telefone_digitos"),
    Index("idx_cliente_empresa_nome", "empresa_id", "nome"),
    Index("idx_cliente_empresa_ativo", "empresa_id", "ativo"),
)

_mapeado = False


def _proxima_versao(atual: int | None) -> int:
    """A versão começa em 0 no cadastro e soma 1 a cada alteração (contrato do RF-BE-003)."""
    return 0 if atual is None else atual + 1


def mapear() -> None:
    """Liga a classe de domínio à tabela (idempotente)."""
    global _mapeado
    if _mapeado:
        return
    mapeador.map_imperatively(
        Cliente,
        tabela_cliente,
        version_id_col=tabela_cliente.c.versao,
        version_id_generator=_proxima_versao,
    )
    _mapeado = True

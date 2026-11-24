"""Criar collation ci_ai e tabela cliente (RF-BE-003, "Modelo de dados").

A collation ICU não determinística ``ci_ai`` (RNF-BE-26) faz comparações e ``LIKE`` ignorarem
maiúsculas e acentos ("jose antonio" encontra "José Antônio"); a coluna ``nome`` a usa. O
documento é único por empresa, entre clientes ativos e inativos (RN-03).

Revisão: 0005
Anterior: 0004

Migrations aplicadas NUNCA são editadas (RNF-BE-20): crie uma nova revisão.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0005"
down_revision: str | None = "0004"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        "CREATE COLLATION IF NOT EXISTS ci_ai "
        "(provider = icu, locale = 'und-u-ks-level1', deterministic = false)"
    )
    instante = sa.TIMESTAMP(timezone=True)
    op.create_table(
        "cliente",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("empresa_id", sa.Uuid(), nullable=False),
        sa.Column("tipo_pessoa", sa.String(10), nullable=False),
        sa.Column("nome", sa.String(150, collation="ci_ai"), nullable=False),
        sa.Column("documento", sa.String(14), nullable=False),
        sa.Column("email", sa.String(160), nullable=True),
        sa.Column("telefone", sa.String(11), nullable=True),
        sa.Column("ativo", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("criado_em", instante, nullable=False),
        sa.Column("atualizado_em", instante, nullable=False),
        sa.Column("versao", sa.BigInteger(), nullable=False),
        # op.f(): nomes definitivos, sem a convenção do metadata (que duplicaria o prefixo).
        sa.PrimaryKeyConstraint("id", name=op.f("pk_cliente")),
        sa.ForeignKeyConstraint(["empresa_id"], ["empresa.id"], name=op.f("fk_cliente_empresa")),
        sa.UniqueConstraint("empresa_id", "documento", name=op.f("uk_cliente_empresa_documento")),
        sa.CheckConstraint(
            "tipo_pessoa IN ('FISICA', 'JURIDICA')", name=op.f("ck_cliente_tipo_pessoa_valido")
        ),
        sa.CheckConstraint(
            "(tipo_pessoa = 'FISICA' AND documento ~ '^[0-9]{11}$') OR "
            "(tipo_pessoa = 'JURIDICA' AND documento ~ '^[0-9]{14}$')",
            name=op.f("ck_cliente_documento_por_tipo"),
        ),
        sa.CheckConstraint("telefone ~ '^[0-9]{10,11}$'", name=op.f("ck_cliente_telefone_digitos")),
    )
    op.create_index(op.f("idx_cliente_empresa_nome"), "cliente", ["empresa_id", "nome"])
    op.create_index(op.f("idx_cliente_empresa_ativo"), "cliente", ["empresa_id", "ativo"])


def downgrade() -> None:
    op.drop_table("cliente")
    op.execute("DROP COLLATION IF EXISTS ci_ai")

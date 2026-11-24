"""Criar tabela fornecedor (RF-BE-004, "Modelo de dados").

Mesmas colunas da tabela ``cliente``, mas cadastro independente: não há chave estrangeira entre
as duas, e o documento é único por empresa só entre fornecedores (RN-02). A coluna ``nome`` usa
a collation ``ci_ai`` criada pela migration 0005 (RNF-BE-26).

Revisão: 0006
Anterior: 0005

Migrations aplicadas NUNCA são editadas (RNF-BE-20): crie uma nova revisão.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0006"
down_revision: str | None = "0005"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    instante = sa.TIMESTAMP(timezone=True)
    op.create_table(
        "fornecedor",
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
        sa.PrimaryKeyConstraint("id", name=op.f("pk_fornecedor")),
        sa.ForeignKeyConstraint(["empresa_id"], ["empresa.id"], name=op.f("fk_fornecedor_empresa")),
        sa.UniqueConstraint(
            "empresa_id", "documento", name=op.f("uk_fornecedor_empresa_documento")
        ),
        sa.CheckConstraint(
            "tipo_pessoa IN ('FISICA', 'JURIDICA')",
            name=op.f("ck_fornecedor_tipo_pessoa_valido"),
        ),
        sa.CheckConstraint(
            "(tipo_pessoa = 'FISICA' AND documento ~ '^[0-9]{11}$') OR "
            "(tipo_pessoa = 'JURIDICA' AND documento ~ '^[0-9]{14}$')",
            name=op.f("ck_fornecedor_documento_por_tipo"),
        ),
        sa.CheckConstraint(
            "telefone ~ '^[0-9]{10,11}$'", name=op.f("ck_fornecedor_telefone_digitos")
        ),
    )
    op.create_index(op.f("idx_fornecedor_empresa_nome"), "fornecedor", ["empresa_id", "nome"])
    op.create_index(op.f("idx_fornecedor_empresa_ativo"), "fornecedor", ["empresa_id", "ativo"])


def downgrade() -> None:
    op.drop_table("fornecedor")

"""Criar tabelas categoria e item_catalogo (RF-BE-005, "Modelo de dados").

Um único catálogo para produtos e serviços, distinguidos por ``tipo`` (RN-02). O nome da
categoria é único na empresa sem distinguir maiúsculas e acentos (collation ``ci_ai``, criada
pela migration 0005). ``estoque_minimo`` já existe para o Suprimentos, mas não é usado pela API
nesta fase (RN-07). A chave item -> categoria não tem cascata: categoria em uso não é excluída.

Revisão: 0007
Anterior: 0006

Migrations aplicadas NUNCA são editadas (RNF-BE-20): crie uma nova revisão.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0007"
down_revision: str | None = "0006"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    instante = sa.TIMESTAMP(timezone=True)
    # op.f(): nomes definitivos, sem a convenção do metadata (que duplicaria o prefixo).
    op.create_table(
        "categoria",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("empresa_id", sa.Uuid(), nullable=False),
        sa.Column("nome", sa.String(80, collation="ci_ai"), nullable=False),
        sa.Column("ativo", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("criado_em", instante, nullable=False),
        sa.Column("atualizado_em", instante, nullable=False),
        sa.Column("versao", sa.BigInteger(), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_categoria")),
        sa.ForeignKeyConstraint(["empresa_id"], ["empresa.id"], name=op.f("fk_categoria_empresa")),
        sa.UniqueConstraint("empresa_id", "nome", name=op.f("uk_categoria_empresa_nome")),
    )
    op.create_table(
        "item_catalogo",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("empresa_id", sa.Uuid(), nullable=False),
        sa.Column("categoria_id", sa.Uuid(), nullable=True),
        sa.Column("tipo", sa.String(10), nullable=False),
        sa.Column("codigo", sa.String(40), nullable=True),
        sa.Column("nome", sa.String(150, collation="ci_ai"), nullable=False),
        sa.Column("descricao", sa.String(500), nullable=True),
        sa.Column("unidade", sa.String(6), nullable=False),
        sa.Column("preco", sa.Numeric(12, 2), nullable=False),
        sa.Column("estoque_minimo", sa.Numeric(15, 3), nullable=False, server_default=sa.text("0")),
        sa.Column("ativo", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("criado_em", instante, nullable=False),
        sa.Column("atualizado_em", instante, nullable=False),
        sa.Column("versao", sa.BigInteger(), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_item_catalogo")),
        sa.ForeignKeyConstraint(
            ["empresa_id"], ["empresa.id"], name=op.f("fk_item_catalogo_empresa")
        ),
        sa.ForeignKeyConstraint(
            ["categoria_id"], ["categoria.id"], name=op.f("fk_item_catalogo_categoria")
        ),
        sa.UniqueConstraint("empresa_id", "codigo", name=op.f("uk_item_catalogo_empresa_codigo")),
        sa.CheckConstraint(
            "tipo IN ('PRODUTO', 'SERVICO')", name=op.f("ck_item_catalogo_tipo_valido")
        ),
        sa.CheckConstraint("preco >= 0", name=op.f("ck_item_catalogo_preco_nao_negativo")),
        sa.CheckConstraint(
            "estoque_minimo >= 0", name=op.f("ck_item_catalogo_estoque_minimo_nao_negativo")
        ),
    )
    op.create_index(
        op.f("idx_item_catalogo_empresa_tipo_ativo"),
        "item_catalogo",
        ["empresa_id", "tipo", "ativo"],
    )
    op.create_index(op.f("idx_item_catalogo_empresa_nome"), "item_catalogo", ["empresa_id", "nome"])
    op.create_index(op.f("idx_item_catalogo_categoria"), "item_catalogo", ["categoria_id"])


def downgrade() -> None:
    op.drop_table("item_catalogo")
    op.drop_table("categoria")

"""Criar tabelas de venda, auditoria e numeração (RF-BE-007, "Modelo de dados").

- ``contador_numeracao``: número sequencial por empresa e tipo, incrementado atomicamente
  (RN-09). Sem ``criado_em``/``versao``: só guarda o último número.
- ``registro_auditoria``: trilha append-only reutilizada pelos requisitos financeiros (RN-12).
  Sem ``atualizado_em``/``versao`` (exceção ao RNF-BE-22: nunca é alterada); um *trigger*
  recusa ``UPDATE`` e ``DELETE``. A função do *trigger* é genérica, para ser reaproveitada por
  outras tabelas append-only (``movimento_caixa``, RF-BE-008).
- ``venda`` e ``item_venda``: o número é nulo até a confirmação e único por empresa (vários
  NULL são aceitos); os itens guardam o *snapshot* do catálogo (RN-05) e saem junto com o
  rascunho excluído (``ON DELETE CASCADE``).

Revisão: 0008
Anterior: 0007

Migrations aplicadas NUNCA são editadas (RNF-BE-20): crie uma nova revisão.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0008"
down_revision: str | None = "0007"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_FUNCAO_APPEND_ONLY = """
CREATE FUNCTION rejeitar_alteracao_append_only() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'A tabela % é append-only: % não é permitido.', TG_TABLE_NAME, TG_OP
        USING ERRCODE = 'restrict_violation';
END;
$$
"""


def upgrade() -> None:
    instante = sa.TIMESTAMP(timezone=True)

    # op.f(): nomes definitivos, sem a convenção do metadata (que duplicaria o prefixo).
    op.create_table(
        "contador_numeracao",
        sa.Column("empresa_id", sa.Uuid(), nullable=False),
        sa.Column("tipo", sa.String(20), nullable=False),
        sa.Column("ultimo_numero", sa.Integer(), nullable=False),
        sa.PrimaryKeyConstraint("empresa_id", "tipo", name=op.f("pk_contador_numeracao")),
        sa.ForeignKeyConstraint(
            ["empresa_id"], ["empresa.id"], name=op.f("fk_contador_numeracao_empresa")
        ),
    )

    op.create_table(
        "registro_auditoria",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("empresa_id", sa.Uuid(), nullable=False),
        sa.Column("entidade", sa.String(30), nullable=False),
        sa.Column("entidade_id", sa.Uuid(), nullable=False),
        sa.Column("acao", sa.String(40), nullable=False),
        sa.Column("usuario_id", sa.Uuid(), nullable=False),
        sa.Column("ocorrido_em", instante, nullable=False),
        sa.Column("detalhe", sa.String(300), nullable=True),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_registro_auditoria")),
        sa.ForeignKeyConstraint(
            ["empresa_id"], ["empresa.id"], name=op.f("fk_registro_auditoria_empresa")
        ),
        sa.ForeignKeyConstraint(
            ["usuario_id"], ["usuario.id"], name=op.f("fk_registro_auditoria_usuario")
        ),
    )
    op.create_index(
        op.f("idx_registro_auditoria_entidade"),
        "registro_auditoria",
        ["empresa_id", "entidade", "entidade_id", "ocorrido_em"],
    )
    op.execute(_FUNCAO_APPEND_ONLY)
    op.execute(
        "CREATE TRIGGER trg_registro_auditoria_append_only "
        "BEFORE UPDATE OR DELETE ON registro_auditoria "
        "FOR EACH ROW EXECUTE FUNCTION rejeitar_alteracao_append_only()"
    )

    op.create_table(
        "venda",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("empresa_id", sa.Uuid(), nullable=False),
        sa.Column("cliente_id", sa.Uuid(), nullable=False),
        sa.Column("numero", sa.Integer(), nullable=True),
        sa.Column("status", sa.String(10), nullable=False),
        sa.Column("data_venda", sa.Date(), nullable=False),
        sa.Column("observacao", sa.String(500), nullable=True),
        sa.Column("total", sa.Numeric(12, 2), nullable=False, server_default=sa.text("0")),
        sa.Column("confirmada_em", instante, nullable=True),
        sa.Column("confirmada_por", sa.Uuid(), nullable=True),
        sa.Column("cancelada_em", instante, nullable=True),
        sa.Column("cancelada_por", sa.Uuid(), nullable=True),
        sa.Column("motivo_cancelamento", sa.String(300), nullable=True),
        sa.Column("criado_em", instante, nullable=False),
        sa.Column("atualizado_em", instante, nullable=False),
        sa.Column("versao", sa.BigInteger(), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_venda")),
        sa.ForeignKeyConstraint(["empresa_id"], ["empresa.id"], name=op.f("fk_venda_empresa")),
        sa.ForeignKeyConstraint(["cliente_id"], ["cliente.id"], name=op.f("fk_venda_cliente")),
        sa.ForeignKeyConstraint(
            ["confirmada_por"], ["usuario.id"], name=op.f("fk_venda_confirmada_por")
        ),
        sa.ForeignKeyConstraint(
            ["cancelada_por"], ["usuario.id"], name=op.f("fk_venda_cancelada_por")
        ),
        sa.UniqueConstraint("empresa_id", "numero", name=op.f("uk_venda_empresa_numero")),
        sa.CheckConstraint(
            "status IN ('RASCUNHO', 'CONFIRMADA', 'CANCELADA')",
            name=op.f("ck_venda_status_valido"),
        ),
        sa.CheckConstraint("total >= 0", name=op.f("ck_venda_total_nao_negativo")),
        sa.CheckConstraint(
            "status = 'RASCUNHO' OR (numero IS NOT NULL AND confirmada_em IS NOT NULL "
            "AND confirmada_por IS NOT NULL)",
            name=op.f("ck_venda_confirmacao_coerente"),
        ),
        sa.CheckConstraint(
            "status <> 'CANCELADA' OR (cancelada_em IS NOT NULL AND cancelada_por IS NOT NULL "
            "AND motivo_cancelamento IS NOT NULL)",
            name=op.f("ck_venda_cancelamento_coerente"),
        ),
    )
    op.create_index(
        op.f("idx_venda_empresa_status_data"), "venda", ["empresa_id", "status", "data_venda"]
    )
    op.create_index(op.f("idx_venda_empresa_cliente"), "venda", ["empresa_id", "cliente_id"])
    op.create_index(op.f("idx_venda_empresa_data"), "venda", ["empresa_id", "data_venda"])
    op.create_index(op.f("idx_venda_cliente"), "venda", ["cliente_id"])

    op.create_table(
        "item_venda",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("empresa_id", sa.Uuid(), nullable=False),
        sa.Column("venda_id", sa.Uuid(), nullable=False),
        sa.Column("item_catalogo_id", sa.Uuid(), nullable=False),
        sa.Column("ordem", sa.SmallInteger(), nullable=False),
        sa.Column("codigo", sa.String(40), nullable=True),
        sa.Column("nome", sa.String(150), nullable=False),
        sa.Column("tipo", sa.String(10), nullable=False),
        sa.Column("unidade", sa.String(6), nullable=False),
        sa.Column("quantidade", sa.Numeric(9, 3), nullable=False),
        sa.Column("preco_unitario", sa.Numeric(12, 2), nullable=False),
        sa.Column("total", sa.Numeric(12, 2), nullable=False),
        sa.Column("criado_em", instante, nullable=False),
        sa.Column("atualizado_em", instante, nullable=False),
        sa.Column("versao", sa.BigInteger(), nullable=False),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_item_venda")),
        sa.ForeignKeyConstraint(["empresa_id"], ["empresa.id"], name=op.f("fk_item_venda_empresa")),
        sa.ForeignKeyConstraint(
            ["venda_id"], ["venda.id"], name=op.f("fk_item_venda_venda"), ondelete="CASCADE"
        ),
        sa.ForeignKeyConstraint(
            ["item_catalogo_id"],
            ["item_catalogo.id"],
            name=op.f("fk_item_venda_item_catalogo"),
        ),
        sa.CheckConstraint("quantidade > 0", name=op.f("ck_item_venda_quantidade_positiva")),
        sa.CheckConstraint("preco_unitario >= 0", name=op.f("ck_item_venda_preco_nao_negativo")),
        sa.CheckConstraint("total >= 0", name=op.f("ck_item_venda_total_nao_negativo")),
    )
    op.create_index(op.f("idx_item_venda_venda"), "item_venda", ["venda_id"])
    op.create_index(op.f("idx_item_venda_item_catalogo"), "item_venda", ["item_catalogo_id"])


def downgrade() -> None:
    op.drop_table("item_venda")
    op.drop_table("venda")
    op.execute("DROP TRIGGER trg_registro_auditoria_append_only ON registro_auditoria")
    op.drop_table("registro_auditoria")
    op.execute("DROP FUNCTION rejeitar_alteracao_append_only()")
    op.drop_table("contador_numeracao")

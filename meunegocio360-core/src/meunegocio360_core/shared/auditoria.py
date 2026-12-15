"""Trilha de auditoria append-only (``registro_auditoria``), criada pelo RF-BE-007 (RN-12) e
reutilizada pelos requisitos financeiros (RF-BE-008 a RF-BE-010).

Cada registro diz quem fez o quê e quando sobre uma entidade, com um detalhe curto (como o
motivo de um cancelamento). Ele NUNCA guarda dados pessoais de clientes (RNF-025) e nunca é
alterado nem excluído: a aplicação só insere e lê, e um *trigger* do banco recusa ``UPDATE`` e
``DELETE`` (migration ``0008``). A tabela não tem ``atualizado_em`` nem ``versao`` (exceção ao
RNF-BE-22 definida no requisito).

As features usam estas funções a partir da própria camada ``infra``, sempre com a sessão da
transação do caso de uso: o registro é gravado junto com a operação, ou não é gravado.
"""

import uuid
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import Column, ForeignKeyConstraint, Index, String, Table, Uuid, insert, select
from sqlalchemy.orm import Session
from sqlalchemy.types import TIMESTAMP

from meunegocio360_core.shared.banco import metadata

tabela_registro_auditoria = Table(
    "registro_auditoria",
    metadata,
    Column("id", Uuid, primary_key=True),
    Column("empresa_id", Uuid, nullable=False),
    Column("entidade", String(30), nullable=False),
    Column("entidade_id", Uuid, nullable=False),
    Column("acao", String(40), nullable=False),
    Column("usuario_id", Uuid, nullable=False),
    Column("ocorrido_em", TIMESTAMP(timezone=True), nullable=False),
    Column("detalhe", String(300), nullable=True),
    ForeignKeyConstraint(["empresa_id"], ["empresa.id"], name="fk_registro_auditoria_empresa"),
    ForeignKeyConstraint(["usuario_id"], ["usuario.id"], name="fk_registro_auditoria_usuario"),
    Index(
        "idx_registro_auditoria_entidade",
        "empresa_id",
        "entidade",
        "entidade_id",
        "ocorrido_em",
    ),
)


@dataclass(frozen=True)
class RegistroAuditoria:
    """Um evento da trilha. ``detalhe`` tem no máximo 300 caracteres."""

    empresa_id: uuid.UUID
    entidade: str
    entidade_id: uuid.UUID
    acao: str
    usuario_id: uuid.UUID
    ocorrido_em: datetime
    detalhe: str | None = None


def registrar(sessao: Session, registro: RegistroAuditoria) -> None:
    """Insere o registro na transação da sessão (sem ``commit``: quem confirma é o caso de uso)."""
    sessao.execute(
        insert(tabela_registro_auditoria).values(
            id=uuid.uuid4(),
            empresa_id=registro.empresa_id,
            entidade=registro.entidade,
            entidade_id=registro.entidade_id,
            acao=registro.acao,
            usuario_id=registro.usuario_id,
            ocorrido_em=registro.ocorrido_em,
            detalhe=registro.detalhe,
        )
    )


def listar(
    sessao: Session, empresa_id: uuid.UUID, entidade: str, entidade_id: uuid.UUID
) -> Sequence[RegistroAuditoria]:
    """Histórico da entidade em ordem cronológica."""
    t = tabela_registro_auditoria
    consulta = (
        select(t.c.acao, t.c.usuario_id, t.c.ocorrido_em, t.c.detalhe)
        .where(
            t.c.empresa_id == empresa_id, t.c.entidade == entidade, t.c.entidade_id == entidade_id
        )
        .order_by(t.c.ocorrido_em, t.c.id)
    )
    return [
        RegistroAuditoria(
            empresa_id=empresa_id,
            entidade=entidade,
            entidade_id=entidade_id,
            acao=linha.acao,
            usuario_id=linha.usuario_id,
            ocorrido_em=linha.ocorrido_em,
            detalhe=linha.detalhe,
        )
        for linha in sessao.execute(consulta)
    ]

"""Numeração sequencial por empresa (``contador_numeracao``), criada pelo RF-BE-007 (RN-09) e
reutilizável por outros documentos numerados.

O próximo número sai de um único comando atômico (``INSERT ... ON CONFLICT ... DO UPDATE ...
RETURNING``): a linha do contador fica bloqueada até o fim da transação, então duas transações
nunca recebem o mesmo número, e um número só "existe" se a transação que o pediu confirmar.
Nunca se usa ``MAX(numero) + 1`` (duplica sob concorrência).
"""

import uuid

from sqlalchemy import (
    Column,
    ForeignKeyConstraint,
    Integer,
    PrimaryKeyConstraint,
    String,
    Table,
    Uuid,
)
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from meunegocio360_core.shared.banco import metadata

tabela_contador_numeracao = Table(
    "contador_numeracao",
    metadata,
    Column("empresa_id", Uuid, nullable=False),
    Column("tipo", String(20), nullable=False),
    Column("ultimo_numero", Integer, nullable=False),
    PrimaryKeyConstraint("empresa_id", "tipo", name="pk_contador_numeracao"),
    ForeignKeyConstraint(["empresa_id"], ["empresa.id"], name="fk_contador_numeracao_empresa"),
)


def proximo_numero(sessao: Session, empresa_id: uuid.UUID, tipo: str) -> int:
    """Incrementa e devolve o contador ``tipo`` da empresa (o primeiro número é 1)."""
    t = tabela_contador_numeracao
    comando = insert(t).values(empresa_id=empresa_id, tipo=tipo, ultimo_numero=1)
    comando = comando.on_conflict_do_update(
        index_elements=[t.c.empresa_id, t.c.tipo],
        set_={"ultimo_numero": t.c.ultimo_numero + 1},
    ).returning(t.c.ultimo_numero)
    return int(sessao.execute(comando).scalar_one())

"""Repositório SQLAlchemy e unidade de trabalho da feature cliente."""

import re
import uuid
from collections.abc import Sequence
from types import TracebackType
from typing import Self

from sqlalchemy import ColumnElement, exists, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sqlalchemy.orm.exc import StaleDataError

from meunegocio360_core.cliente.domain.cliente import Cliente
from meunegocio360_core.cliente.domain.erros import (
    ClienteComHistoricoError,
    DocumentoDuplicadoError,
)
from meunegocio360_core.cliente.domain.portas import FiltroDeClientes, Situacao
from meunegocio360_core.cliente.infra.orm import UK_EMPRESA_DOCUMENTO, tabela_cliente
from meunegocio360_core.shared.banco import FabricaDeSessoes
from meunegocio360_core.shared.dominio import VersaoDesatualizadaError

# Campos aceitos no ``sort`` (lista fechada, RNF-BE-16) e a coluna de cada um.
_COLUNAS_DE_ORDENACAO = {"nome": tabela_cliente.c.nome, "criadoEm": tabela_cliente.c.criado_em}

# SQLSTATE 23503: chave estrangeira violada. Quando a tabela da restrição não é ``cliente``,
# outra tabela (de um requisito futuro) ainda referencia o cliente excluído: é histórico, não
# erro técnico (RN-05).
_VIOLACAO_DE_CHAVE_ESTRANGEIRA = "23503"


def _padrao_contem(texto: str) -> str:
    """Padrão ``LIKE`` "contém", com ``%``, ``_`` e ``\\`` escapados (curingas literais).

    O padrão vai como parâmetro da consulta, nunca concatenado no SQL (sem injeção).
    """
    return "%" + re.sub(r"([\\%_])", r"\\\1", texto) + "%"


def _criterio_de_busca(q: str) -> ColumnElement[bool]:
    """RN-08: nome contém ``q`` (a collation ``ci_ai`` ignora maiúsculas e acentos) OU
    documento contém os dígitos de ``q`` (a máscara é ignorada)."""
    t = tabela_cliente
    criterios = [t.c.nome.like(_padrao_contem(q))]
    digitos = re.sub(r"\D", "", q)
    if digitos:
        criterios.append(t.c.documento.like(_padrao_contem(digitos)))
    return or_(*criterios)


class RepositorioSqlDeClientes:
    """Toda consulta filtra por ``empresa_id`` (RN-01): sem vazamento entre empresas."""

    def __init__(self, sessao: Session) -> None:
        self._sessao = sessao

    def listar(
        self, empresa_id: uuid.UUID, filtro: FiltroDeClientes
    ) -> tuple[Sequence[Cliente], int]:
        t = tabela_cliente
        criterios: list[ColumnElement[bool]] = [t.c.empresa_id == empresa_id]
        if filtro.situacao is not Situacao.TODOS:
            criterios.append(t.c.ativo.is_(filtro.situacao is Situacao.ATIVO))
        if filtro.q:
            criterios.append(_criterio_de_busca(filtro.q))

        total = self._sessao.scalar(select(func.count()).select_from(t).where(*criterios)) or 0

        # A API só aceita os campos da lista; um campo fora dela é erro de programação.
        coluna = _COLUNAS_DE_ORDENACAO[filtro.ordenacao.campo]
        ordem = coluna.desc() if filtro.ordenacao.decrescente else coluna.asc()
        consulta = (
            select(Cliente)
            .where(*criterios)
            .order_by(ordem, t.c.id)  # desempate pelo id: páginas estáveis
            .offset(filtro.paginacao.deslocamento)
            .limit(filtro.paginacao.tamanho)
        )
        return self._sessao.scalars(consulta).all(), total

    def buscar(self, empresa_id: uuid.UUID, cliente_id: uuid.UUID) -> Cliente | None:
        t = tabela_cliente
        consulta = select(Cliente).where(t.c.empresa_id == empresa_id, t.c.id == cliente_id)
        return self._sessao.scalars(consulta).one_or_none()

    def buscar_para_atualizacao(
        self, empresa_id: uuid.UUID, cliente_id: uuid.UUID
    ) -> Cliente | None:
        t = tabela_cliente
        consulta = (
            select(Cliente)
            .where(t.c.empresa_id == empresa_id, t.c.id == cliente_id)
            .with_for_update()
        )
        return self._sessao.scalars(consulta).one_or_none()

    def existe_documento(
        self, empresa_id: uuid.UUID, documento: str, *, exceto_id: uuid.UUID | None = None
    ) -> bool:
        t = tabela_cliente
        criterio = (t.c.empresa_id == empresa_id) & (t.c.documento == documento)
        if exceto_id is not None:
            criterio = criterio & (t.c.id != exceto_id)
        return bool(self._sessao.scalar(select(exists().where(criterio))))

    def adicionar(self, cliente: Cliente) -> None:
        self._sessao.add(cliente)

    def remover(self, cliente: Cliente) -> None:
        self._sessao.delete(cliente)


class UnidadeDeTrabalhoSql:
    """Uma sessão (e transação) por caso de uso; sem commit explícito, tudo é desfeito."""

    clientes: RepositorioSqlDeClientes

    def __init__(self, fabrica_de_sessoes: FabricaDeSessoes) -> None:
        self._fabrica = fabrica_de_sessoes

    def __enter__(self) -> Self:
        self._sessao = self._fabrica()
        self.clientes = RepositorioSqlDeClientes(self._sessao)
        return self

    def __exit__(
        self,
        tipo: type[BaseException] | None,
        erro: BaseException | None,
        rastro: TracebackType | None,
    ) -> None:
        self._sessao.rollback()
        self._sessao.close()

    def commit(self) -> None:
        """Confirma a transação. Corridas que só o banco detecta viram erros de negócio, e
        nunca um 500 (RNF-BE-15): duas alterações sobre a mesma versão (``VERSION_CONFLICT``),
        dois cadastros simultâneos com o mesmo documento ou a exclusão de um cliente que outra
        tabela ainda referencia."""
        try:
            self._sessao.commit()
        except StaleDataError:
            raise VersaoDesatualizadaError from None
        except IntegrityError as erro:
            diagnostico = getattr(erro.orig, "diag", None)
            if getattr(diagnostico, "constraint_name", None) == UK_EMPRESA_DOCUMENTO:
                raise DocumentoDuplicadoError from None
            if (
                getattr(erro.orig, "sqlstate", None) == _VIOLACAO_DE_CHAVE_ESTRANGEIRA
                and getattr(diagnostico, "table_name", None) != tabela_cliente.name
            ):
                raise ClienteComHistoricoError from None
            raise

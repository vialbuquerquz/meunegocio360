"""Repositório SQLAlchemy e unidade de trabalho da feature cliente."""

import uuid
from collections.abc import Sequence
from types import TracebackType
from typing import Self

from sqlalchemy import ColumnElement, exists, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sqlalchemy.orm.exc import StaleDataError

from meunegocio360_core.cliente.domain.cliente import Cliente
from meunegocio360_core.cliente.domain.erros import (
    ClienteComHistoricoError,
    DocumentoDuplicadoError,
)
from meunegocio360_core.cliente.domain.portas import FiltroDeClientes
from meunegocio360_core.cliente.infra.orm import UK_EMPRESA_DOCUMENTO, tabela_cliente
from meunegocio360_core.shared.banco import FabricaDeSessoes
from meunegocio360_core.shared.busca import contem, nome_ou_documento, por_situacao
from meunegocio360_core.shared.dominio import VersaoDesatualizadaError

# Campos aceitos no ``sort`` (lista fechada, RNF-BE-16) e a coluna de cada um.
_COLUNAS_DE_ORDENACAO = {"nome": tabela_cliente.c.nome, "criadoEm": tabela_cliente.c.criado_em}

# SQLSTATE 23503: chave estrangeira violada. Quando a tabela da restrição não é ``cliente``,
# outra tabela (de um requisito futuro) ainda referencia o cliente excluído: é histórico, não
# erro técnico (RN-05).
_VIOLACAO_DE_CHAVE_ESTRANGEIRA = "23503"


class RepositorioSqlDeClientes:
    """Toda consulta filtra por ``empresa_id`` (RN-01): sem vazamento entre empresas."""

    def __init__(self, sessao: Session) -> None:
        self._sessao = sessao

    def listar(
        self, empresa_id: uuid.UUID, filtro: FiltroDeClientes
    ) -> tuple[Sequence[Cliente], int]:
        t = tabela_cliente
        criterios: list[ColumnElement[bool]] = [t.c.empresa_id == empresa_id]
        situacao = por_situacao(t.c.ativo, filtro.situacao)
        if situacao is not None:
            criterios.append(situacao)
        if filtro.q:  # RN-08: nome (sem acento e caixa) ou dígitos do documento
            criterios.append(nome_ou_documento(t.c.nome, t.c.documento, filtro.q))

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

    def buscar_por_ids(self, empresa_id: uuid.UUID, ids: Sequence[uuid.UUID]) -> Sequence[Cliente]:
        if not ids:
            return []
        t = tabela_cliente
        consulta = select(Cliente).where(t.c.empresa_id == empresa_id, t.c.id.in_(ids))
        return self._sessao.scalars(consulta).all()

    def ids_por_nome(self, empresa_id: uuid.UUID, q: str) -> Sequence[uuid.UUID]:
        t = tabela_cliente
        consulta = select(t.c.id).where(t.c.empresa_id == empresa_id, contem(t.c.nome, q))
        return self._sessao.scalars(consulta).all()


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

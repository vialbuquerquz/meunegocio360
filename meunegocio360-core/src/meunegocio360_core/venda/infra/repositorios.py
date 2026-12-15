"""Repositórios SQLAlchemy e unidade de trabalho da feature venda."""

import uuid
from collections.abc import Sequence
from types import TracebackType
from typing import Self

from sqlalchemy import ColumnElement, Select, false, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sqlalchemy.orm.exc import StaleDataError

from meunegocio360_core.shared import auditoria, numeracao
from meunegocio360_core.shared.auditoria import RegistroAuditoria
from meunegocio360_core.shared.banco import FabricaDeSessoes
from meunegocio360_core.shared.dominio import VersaoDesatualizadaError
from meunegocio360_core.venda.domain.erros import ClienteInvalidoError, ItemInvalidoError
from meunegocio360_core.venda.domain.portas import FiltroDeVendas
from meunegocio360_core.venda.domain.venda import Venda
from meunegocio360_core.venda.infra.orm import tabela_venda

# Campos aceitos no ``sort`` (lista fechada, RNF-BE-16) e a coluna de cada um.
_COLUNAS_DE_ORDENACAO = {
    "dataVenda": tabela_venda.c.data_venda,
    "numero": tabela_venda.c.numero,
    "total": tabela_venda.c.total,
    "criadoEm": tabela_venda.c.criado_em,
}


class RepositorioSqlDeVendas:
    """Toda consulta filtra por ``empresa_id`` (RN-01)."""

    def __init__(self, sessao: Session) -> None:
        self._sessao = sessao

    def listar(self, empresa_id: uuid.UUID, filtro: FiltroDeVendas) -> tuple[Sequence[Venda], int]:
        t = tabela_venda
        criterios: list[ColumnElement[bool]] = [t.c.empresa_id == empresa_id]
        if filtro.status is not None:
            criterios.append(t.c.status == filtro.status)
        if filtro.cliente_id is not None:
            criterios.append(t.c.cliente_id == filtro.cliente_id)
        if filtro.de is not None:
            criterios.append(t.c.data_venda >= filtro.de)
        if filtro.ate is not None:
            criterios.append(t.c.data_venda <= filtro.ate)
        if filtro.clientes_por_nome is not None:  # houve ``q`` (RN-14)
            alternativas: list[ColumnElement[bool]] = []
            if filtro.numero is not None:
                alternativas.append(t.c.numero == filtro.numero)
            if filtro.clientes_por_nome:
                alternativas.append(t.c.cliente_id.in_(filtro.clientes_por_nome))
            criterios.append(or_(*alternativas) if alternativas else false())

        total = self._sessao.scalar(select(func.count()).select_from(t).where(*criterios)) or 0
        coluna = _COLUNAS_DE_ORDENACAO[filtro.ordenacao.campo]  # a API só aceita a lista
        # Rascunhos (sem número) ficam no fim na ordenação por número, nos dois sentidos.
        ordem = coluna.desc().nulls_last() if filtro.ordenacao.decrescente else coluna.asc()
        consulta = (
            select(Venda)
            .where(*criterios)
            .order_by(ordem, t.c.criado_em.desc(), t.c.id)  # desempate: páginas estáveis
            .offset(filtro.paginacao.deslocamento)
            .limit(filtro.paginacao.tamanho)
        )
        return self._sessao.scalars(consulta).all(), total

    def _por_id(self, empresa_id: uuid.UUID, venda_id: uuid.UUID) -> Select:
        t = tabela_venda
        return select(Venda).where(t.c.empresa_id == empresa_id, t.c.id == venda_id)

    def buscar(self, empresa_id: uuid.UUID, venda_id: uuid.UUID) -> Venda | None:
        return self._sessao.scalars(self._por_id(empresa_id, venda_id)).one_or_none()

    def buscar_para_atualizacao(self, empresa_id: uuid.UUID, venda_id: uuid.UUID) -> Venda | None:
        consulta = self._por_id(empresa_id, venda_id).with_for_update(of=tabela_venda)
        return self._sessao.scalars(consulta).one_or_none()

    def adicionar(self, venda: Venda) -> None:
        self._sessao.add(venda)

    def remover(self, venda: Venda) -> None:
        self._sessao.delete(venda)


class TrilhaSqlDeAuditoria:
    def __init__(self, sessao: Session) -> None:
        self._sessao = sessao

    def registrar(self, registro: RegistroAuditoria) -> None:
        auditoria.registrar(self._sessao, registro)

    def historico(
        self, empresa_id: uuid.UUID, entidade: str, entidade_id: uuid.UUID
    ) -> Sequence[RegistroAuditoria]:
        return auditoria.listar(self._sessao, empresa_id, entidade, entidade_id)


class NumeracaoSql:
    def __init__(self, sessao: Session) -> None:
        self._sessao = sessao

    def proximo(self, empresa_id: uuid.UUID, tipo: str) -> int:
        return numeracao.proximo_numero(self._sessao, empresa_id, tipo)


class UnidadeDeTrabalhoSql:
    """Uma sessão (e transação) por caso de uso; sem commit explícito, tudo é desfeito."""

    vendas: RepositorioSqlDeVendas
    auditoria: TrilhaSqlDeAuditoria
    numeracao: NumeracaoSql
    transacao: Session

    def __init__(self, fabrica_de_sessoes: FabricaDeSessoes) -> None:
        self._fabrica = fabrica_de_sessoes

    def __enter__(self) -> Self:
        self._sessao = self._fabrica()
        self.transacao = self._sessao
        self.vendas = RepositorioSqlDeVendas(self._sessao)
        self.auditoria = TrilhaSqlDeAuditoria(self._sessao)
        self.numeracao = NumeracaoSql(self._sessao)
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
        nunca um 500 (RNF-BE-15): versão desatualizada, e cliente ou item excluído entre a
        validação e a gravação da venda."""
        try:
            self._sessao.commit()
        except StaleDataError:
            raise VersaoDesatualizadaError from None
        except IntegrityError as erro:
            restricao = getattr(getattr(erro.orig, "diag", None), "constraint_name", None)
            if restricao == "fk_venda_cliente":
                raise ClienteInvalidoError from None
            if restricao == "fk_item_venda_item_catalogo":
                raise ItemInvalidoError([]) from None
            raise

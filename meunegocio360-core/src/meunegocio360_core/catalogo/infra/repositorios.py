"""Repositórios SQLAlchemy e unidade de trabalho da feature catálogo."""

import uuid
from collections.abc import Sequence
from types import TracebackType
from typing import Self

from sqlalchemy import ColumnElement, Select, exists, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sqlalchemy.orm.exc import StaleDataError

from meunegocio360_core.catalogo.domain.catalogo import Categoria, ItemCatalogo
from meunegocio360_core.catalogo.domain.erros import (
    CategoriaEmUsoError,
    CategoriaInvalidaError,
    CodigoDuplicadoError,
    NomeCategoriaDuplicadoError,
)
from meunegocio360_core.catalogo.domain.portas import FiltroDeCategorias, FiltroDeItens
from meunegocio360_core.catalogo.infra.orm import (
    FK_ITEM_CATEGORIA,
    UK_CATEGORIA_NOME,
    UK_ITEM_CODIGO,
    tabela_categoria,
    tabela_item,
)
from meunegocio360_core.shared.banco import COLLATION_CI_AI, FabricaDeSessoes
from meunegocio360_core.shared.busca import contem, por_situacao
from meunegocio360_core.shared.dominio import VersaoDesatualizadaError
from meunegocio360_core.shared.paginacao import Ordenacao, Paginacao

# Campos aceitos no ``sort`` (lista fechada, RNF-BE-16) e a coluna de cada um.
_ORDENACAO_CATEGORIAS = {"nome": tabela_categoria.c.nome}
_ORDENACAO_ITENS = {
    "nome": tabela_item.c.nome,
    "preco": tabela_item.c.preco,
    "criadoEm": tabela_item.c.criado_em,
}


def _paginar(
    sessao: Session,
    consulta: Select,
    criterios: list[ColumnElement[bool]],
    colunas: dict,
    id_coluna: ColumnElement,
    ordenacao: Ordenacao,
    paginacao: Paginacao,
) -> tuple[Sequence, int]:
    tabela = id_coluna.table
    total = sessao.scalar(select(func.count()).select_from(tabela).where(*criterios)) or 0
    coluna = colunas[ordenacao.campo]  # a API só aceita os campos da lista
    ordem = coluna.desc() if ordenacao.decrescente else coluna.asc()
    pagina = (
        consulta.where(*criterios)
        .order_by(ordem, id_coluna)  # desempate pelo id: páginas estáveis
        .offset(paginacao.deslocamento)
        .limit(paginacao.tamanho)
    )
    return sessao.scalars(pagina).unique().all(), total


class RepositorioSqlDeCategorias:
    """Toda consulta filtra por ``empresa_id`` (RN-01)."""

    def __init__(self, sessao: Session) -> None:
        self._sessao = sessao
        self.houve_exclusao = False

    def listar(
        self, empresa_id: uuid.UUID, filtro: FiltroDeCategorias
    ) -> tuple[Sequence[Categoria], int]:
        t = tabela_categoria
        criterios: list[ColumnElement[bool]] = [t.c.empresa_id == empresa_id]
        situacao = por_situacao(t.c.ativo, filtro.situacao)
        if situacao is not None:
            criterios.append(situacao)
        if filtro.q:
            criterios.append(contem(t.c.nome, filtro.q))
        return _paginar(
            self._sessao,
            select(Categoria),
            criterios,
            _ORDENACAO_CATEGORIAS,
            t.c.id,
            filtro.ordenacao,
            filtro.paginacao,
        )

    def _por_id(self, empresa_id: uuid.UUID, categoria_id: uuid.UUID) -> Select:
        t = tabela_categoria
        return select(Categoria).where(t.c.empresa_id == empresa_id, t.c.id == categoria_id)

    def buscar_para_atualizacao(
        self, empresa_id: uuid.UUID, categoria_id: uuid.UUID
    ) -> Categoria | None:
        consulta = self._por_id(empresa_id, categoria_id).with_for_update()
        return self._sessao.scalars(consulta).one_or_none()

    def buscar_para_associacao(
        self, empresa_id: uuid.UUID, categoria_id: uuid.UUID
    ) -> Categoria | None:
        consulta = self._por_id(empresa_id, categoria_id).with_for_update(read=True)
        return self._sessao.scalars(consulta).one_or_none()

    def existe_nome(
        self, empresa_id: uuid.UUID, nome: str, *, exceto_id: uuid.UUID | None = None
    ) -> bool:
        t = tabela_categoria
        # A comparação usa a collation ci_ai da coluna: sem distinguir caixa e acentos.
        criterio = (t.c.empresa_id == empresa_id) & (t.c.nome == nome)
        if exceto_id is not None:
            criterio = criterio & (t.c.id != exceto_id)
        return bool(self._sessao.scalar(select(exists().where(criterio))))

    def contar_itens(self, empresa_id: uuid.UUID, categoria_id: uuid.UUID) -> int:
        t = tabela_item
        consulta = select(func.count()).where(
            t.c.empresa_id == empresa_id, t.c.categoria_id == categoria_id
        )
        return self._sessao.scalar(consulta) or 0

    def adicionar(self, categoria: Categoria) -> None:
        self._sessao.add(categoria)

    def remover(self, categoria: Categoria) -> None:
        self._sessao.delete(categoria)
        self.houve_exclusao = True


class RepositorioSqlDeItens:
    """Toda consulta filtra por ``empresa_id`` (RN-01)."""

    def __init__(self, sessao: Session) -> None:
        self._sessao = sessao

    def listar(
        self, empresa_id: uuid.UUID, filtro: FiltroDeItens
    ) -> tuple[Sequence[ItemCatalogo], int]:
        t = tabela_item
        criterios: list[ColumnElement[bool]] = [t.c.empresa_id == empresa_id]
        if filtro.tipo is not None:
            # RN-08: igualdade com o tipo pedido (nunca "diferente de SERVICO").
            criterios.append(t.c.tipo == filtro.tipo)
        if filtro.categoria_id is not None:
            criterios.append(t.c.categoria_id == filtro.categoria_id)
        situacao = por_situacao(t.c.ativo, filtro.situacao)
        if situacao is not None:
            criterios.append(situacao)
        if filtro.q:
            # RN-10: nome ou código, sem distinguir caixa e acentos.
            criterios.append(
                or_(
                    contem(t.c.nome, filtro.q),
                    contem(t.c.codigo, filtro.q, collation=COLLATION_CI_AI),
                )
            )
        return _paginar(
            self._sessao,
            select(ItemCatalogo),
            criterios,
            _ORDENACAO_ITENS,
            t.c.id,
            filtro.ordenacao,
            filtro.paginacao,
        )

    def _por_id(self, empresa_id: uuid.UUID, item_id: uuid.UUID) -> Select:
        t = tabela_item
        return select(ItemCatalogo).where(t.c.empresa_id == empresa_id, t.c.id == item_id)

    def buscar(self, empresa_id: uuid.UUID, item_id: uuid.UUID) -> ItemCatalogo | None:
        return self._sessao.scalars(self._por_id(empresa_id, item_id)).unique().one_or_none()

    def buscar_para_atualizacao(
        self, empresa_id: uuid.UUID, item_id: uuid.UUID
    ) -> ItemCatalogo | None:
        # ``of``: bloqueia só a linha do item. A categoria vem por LEFT JOIN, e o PostgreSQL
        # não aceita FOR UPDATE no lado anulável de um outer join.
        consulta = self._por_id(empresa_id, item_id).with_for_update(of=tabela_item)
        return self._sessao.scalars(consulta).unique().one_or_none()

    def existe_codigo(
        self, empresa_id: uuid.UUID, codigo: str, *, exceto_id: uuid.UUID | None = None
    ) -> bool:
        t = tabela_item
        criterio = (t.c.empresa_id == empresa_id) & (t.c.codigo == codigo)
        if exceto_id is not None:
            criterio = criterio & (t.c.id != exceto_id)
        return bool(self._sessao.scalar(select(exists().where(criterio))))

    def adicionar(self, item: ItemCatalogo) -> None:
        self._sessao.add(item)

    def remover(self, item: ItemCatalogo) -> None:
        self._sessao.delete(item)

    def buscar_por_ids(
        self, empresa_id: uuid.UUID, ids: Sequence[uuid.UUID]
    ) -> Sequence[ItemCatalogo]:
        if not ids:
            return []
        t = tabela_item
        consulta = select(ItemCatalogo).where(t.c.empresa_id == empresa_id, t.c.id.in_(ids))
        return self._sessao.scalars(consulta).unique().all()


# Violações de unicidade traduzidas para o erro de negócio correspondente (RNF-BE-15).
_ERRO_POR_RESTRICAO = {
    UK_CATEGORIA_NOME: NomeCategoriaDuplicadoError,
    UK_ITEM_CODIGO: CodigoDuplicadoError,
}


class UnidadeDeTrabalhoSql:
    """Uma sessão (e transação) por caso de uso; sem commit explícito, tudo é desfeito."""

    categorias: RepositorioSqlDeCategorias
    itens: RepositorioSqlDeItens

    def __init__(self, fabrica_de_sessoes: FabricaDeSessoes) -> None:
        self._fabrica = fabrica_de_sessoes

    def __enter__(self) -> Self:
        self._sessao = self._fabrica()
        self.categorias = RepositorioSqlDeCategorias(self._sessao)
        self.itens = RepositorioSqlDeItens(self._sessao)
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
        nunca um 500: versão desatualizada, código ou nome de categoria repetidos ao mesmo
        tempo, e a chave estrangeira item -> categoria (excluir categoria que acabou de ganhar
        um item, ou associar uma categoria que acabou de ser excluída)."""
        try:
            self._sessao.commit()
        except StaleDataError:
            raise VersaoDesatualizadaError from None
        except IntegrityError as erro:
            restricao = getattr(getattr(erro.orig, "diag", None), "constraint_name", None)
            if restricao in _ERRO_POR_RESTRICAO:
                raise _ERRO_POR_RESTRICAO[restricao] from None
            if restricao == FK_ITEM_CATEGORIA:
                if self.categorias.houve_exclusao:
                    raise CategoriaEmUsoError from None
                raise CategoriaInvalidaError from None
            raise

"""Casos de uso do catálogo (RF-BE-005, "Contrato da API" e "Regras de negócio").

Todos resolvem o ``empresa_id`` no servidor pelo ``EmpresaAtiva`` (RN-01, RNF-096) e só
enxergam registros dessa empresa. A autorização por perfil é aplicada nas rotas. As unicidades
(código do item, nome da categoria) são checadas antes para devolver o erro certo, e o banco as
garante de novo contra condições de corrida.
"""

import uuid
from collections.abc import Sequence

from meunegocio360_core.catalogo.application.comum import (
    CategoriaResumo,
    FabricaDeUnidadeDeTrabalho,
    ItemResumo,
    ProvedorDeEmpresaAtiva,
    UnidadeDeTrabalho,
)
from meunegocio360_core.catalogo.domain.catalogo import Categoria, DadosDoItem, ItemCatalogo
from meunegocio360_core.catalogo.domain.erros import (
    CategoriaEmUsoError,
    CategoriaInvalidaError,
    CategoriaNaoEncontradaError,
    CodigoDuplicadoError,
    ItemComHistoricoError,
    ItemNaoEncontradoError,
    NomeCategoriaDuplicadoError,
)
from meunegocio360_core.catalogo.domain.portas import (
    FiltroDeCategorias,
    FiltroDeItens,
    VerificadorVinculoItem,
)
from meunegocio360_core.shared.paginacao import Pagina
from meunegocio360_core.shared.relogio import Relogio


class _CasoDeUso:
    def __init__(
        self,
        nova_unidade_de_trabalho: FabricaDeUnidadeDeTrabalho,
        empresa_ativa: ProvedorDeEmpresaAtiva,
        relogio: Relogio,
    ) -> None:
        self._nova_uow = nova_unidade_de_trabalho
        self._empresa_ativa = empresa_ativa
        self._relogio = relogio


# =========================================================================== categorias


def _categoria_para_alterar(
    uow: UnidadeDeTrabalho, empresa_id: uuid.UUID, categoria_id: uuid.UUID
) -> Categoria:
    categoria = uow.categorias.buscar_para_atualizacao(empresa_id, categoria_id)
    if categoria is None:
        raise CategoriaNaoEncontradaError
    return categoria


class ListarCategorias(_CasoDeUso):
    def executar(self, filtro: FiltroDeCategorias) -> Pagina[CategoriaResumo]:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            categorias, total = uow.categorias.listar(empresa_id, filtro)
            return Pagina(
                [CategoriaResumo.de(c) for c in categorias],
                filtro.paginacao.pagina,
                filtro.paginacao.tamanho,
                total,
            )


class CadastrarCategoria(_CasoDeUso):
    """``POST /categorias`` (RN-06: nome único sem distinguir maiúsculas e acentos)."""

    def executar(self, nome: str) -> CategoriaResumo:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            if uow.categorias.existe_nome(empresa_id, nome):
                raise NomeCategoriaDuplicadoError
            categoria = Categoria.cadastrar(empresa_id, nome, self._relogio.agora())
            uow.categorias.adicionar(categoria)
            uow.commit()
            return CategoriaResumo.de(categoria)


class RenomearCategoria(_CasoDeUso):
    """``PUT /categorias/{id}``, com a versão lida."""

    def executar(self, categoria_id: uuid.UUID, nome: str, versao: int) -> CategoriaResumo:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            categoria = _categoria_para_alterar(uow, empresa_id, categoria_id)
            categoria.conferir_versao(versao)
            if uow.categorias.existe_nome(empresa_id, nome, exceto_id=categoria.id):
                raise NomeCategoriaDuplicadoError
            categoria.renomear(nome, self._relogio.agora())
            uow.commit()
            return CategoriaResumo.de(categoria)


class AlterarSituacaoCategoria(_CasoDeUso):
    """``PATCH /categorias/{id}/situacao``. RN-05: inativar não altera os itens que a usam."""

    def executar(self, categoria_id: uuid.UUID, ativo: bool, versao: int) -> CategoriaResumo:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            categoria = _categoria_para_alterar(uow, empresa_id, categoria_id)
            if categoria.ativo == ativo:  # idempotente: já está na situação pedida
                return CategoriaResumo.de(categoria)
            categoria.conferir_versao(versao)
            categoria.alterar_situacao(ativo, self._relogio.agora())
            uow.commit()
            return CategoriaResumo.de(categoria)


class ExcluirCategoria(_CasoDeUso):
    """``DELETE /categorias/{id}``: só sem itens vinculados (RN-06); nunca em cascata."""

    def executar(self, categoria_id: uuid.UUID) -> None:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            categoria = _categoria_para_alterar(uow, empresa_id, categoria_id)
            quantidade = uow.categorias.contar_itens(empresa_id, categoria.id)
            if quantidade:
                raise CategoriaEmUsoError(quantidade)
            uow.categorias.remover(categoria)
            uow.commit()


# =========================================================================== itens


def _item_para_alterar(
    uow: UnidadeDeTrabalho, empresa_id: uuid.UUID, item_id: uuid.UUID
) -> ItemCatalogo:
    item = uow.itens.buscar_para_atualizacao(empresa_id, item_id)
    if item is None:
        raise ItemNaoEncontradoError
    return item


def _categoria_para_associar(
    uow: UnidadeDeTrabalho, empresa_id: uuid.UUID, categoria_id: uuid.UUID | None
) -> Categoria | None:
    """RN-05: a categoria deve existir na empresa ativa e estar ativa na associação."""
    if categoria_id is None:
        return None
    categoria = uow.categorias.buscar_para_associacao(empresa_id, categoria_id)
    if categoria is None or not categoria.ativo:
        raise CategoriaInvalidaError
    return categoria


class ListarItens(_CasoDeUso):
    """``GET /itens-catalogo``: filtros ``q``, ``tipo``, ``categoriaId`` e ``situacao`` (E)."""

    def executar(self, filtro: FiltroDeItens) -> Pagina[ItemResumo]:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            itens, total = uow.itens.listar(empresa_id, filtro)
            return Pagina(
                [ItemResumo.de(i) for i in itens],
                filtro.paginacao.pagina,
                filtro.paginacao.tamanho,
                total,
            )


class ObterItem(_CasoDeUso):
    def executar(self, item_id: uuid.UUID) -> ItemResumo:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            item = uow.itens.buscar(empresa_id, item_id)
            if item is None:
                raise ItemNaoEncontradoError
            return ItemResumo.de(item)


class CadastrarItem(_CasoDeUso):
    """``POST /itens-catalogo`` (RN-01 a RN-05)."""

    def executar(self, dados: DadosDoItem) -> ItemResumo:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            if dados.codigo is not None and uow.itens.existe_codigo(empresa_id, dados.codigo):
                raise CodigoDuplicadoError
            categoria = _categoria_para_associar(uow, empresa_id, dados.categoria_id)
            item = ItemCatalogo.cadastrar(empresa_id, dados, categoria, self._relogio.agora())
            uow.itens.adicionar(item)
            uow.commit()
            return ItemResumo.de(item)


class AtualizarItem(_CasoDeUso):
    """``PUT /itens-catalogo/{id}``: versão lida (RN-10) e tipo imutável (RN-02)."""

    def executar(self, item_id: uuid.UUID, dados: DadosDoItem, versao: int) -> ItemResumo:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            item = _item_para_alterar(uow, empresa_id, item_id)
            item.conferir_versao(versao)
            if (
                dados.codigo is not None
                and dados.codigo != item.codigo
                and uow.itens.existe_codigo(empresa_id, dados.codigo, exceto_id=item.id)
            ):
                raise CodigoDuplicadoError
            # RN-05 vale na associação: manter a categoria atual (mesmo que ela tenha sido
            # inativada depois) não é uma nova associação.
            atual = item.categoria
            if atual is not None and dados.categoria_id == atual.id:
                categoria = atual
            else:
                categoria = _categoria_para_associar(uow, empresa_id, dados.categoria_id)
            item.alterar(dados, categoria, self._relogio.agora())
            uow.commit()
            return ItemResumo.de(item)


class AlterarSituacaoItem(_CasoDeUso):
    """``PATCH /itens-catalogo/{id}/situacao`` (idempotente)."""

    def executar(self, item_id: uuid.UUID, ativo: bool, versao: int) -> ItemResumo:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            item = _item_para_alterar(uow, empresa_id, item_id)
            if item.ativo == ativo:
                return ItemResumo.de(item)
            item.conferir_versao(versao)
            item.alterar_situacao(ativo, self._relogio.agora())
            uow.commit()
            return ItemResumo.de(item)


class ExcluirItem(_CasoDeUso):
    """``DELETE /itens-catalogo/{id}``: só sem vínculos (RN-09), pelo ponto de extensão."""

    def __init__(
        self,
        nova_unidade_de_trabalho: FabricaDeUnidadeDeTrabalho,
        empresa_ativa: ProvedorDeEmpresaAtiva,
        relogio: Relogio,
        verificadores: Sequence[VerificadorVinculoItem],
    ) -> None:
        super().__init__(nova_unidade_de_trabalho, empresa_ativa, relogio)
        self._verificadores = verificadores

    def executar(self, item_id: uuid.UUID) -> None:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            item = _item_para_alterar(uow, empresa_id, item_id)
            if any(v.possui_vinculo(empresa_id, item.id) for v in self._verificadores):
                raise ItemComHistoricoError
            uow.itens.remover(item)
            uow.commit()

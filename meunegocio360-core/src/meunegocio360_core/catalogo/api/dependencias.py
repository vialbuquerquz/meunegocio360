"""Montagem dos casos de uso por requisição, com injeção por construtor (RNF-BE-03)."""

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, Request

from meunegocio360_core.catalogo.application import casos_de_uso as uc
from meunegocio360_core.catalogo.application.comum import (
    FabricaDeUnidadeDeTrabalho,
    ProvedorDeEmpresaAtiva,
)
from meunegocio360_core.catalogo.domain.portas import VerificadorVinculoItem
from meunegocio360_core.shared.relogio import Relogio


@dataclass(frozen=True)
class ContextoCatalogo:
    nova_unidade_de_trabalho: FabricaDeUnidadeDeTrabalho
    relogio: Relogio
    empresa_ativa: ProvedorDeEmpresaAtiva
    # Lista viva: os requisitos que criarem vínculos acrescentam o seu verificador (RN-09).
    verificadores_de_vinculo: Sequence[VerificadorVinculoItem]


def _contexto(request: Request) -> ContextoCatalogo:
    return request.app.state.catalogo


Contexto = Annotated[ContextoCatalogo, Depends(_contexto)]


def _montar[T: uc._CasoDeUso](classe: type[T], ctx: ContextoCatalogo) -> T:
    return classe(ctx.nova_unidade_de_trabalho, ctx.empresa_ativa, ctx.relogio)


def listar_categorias(ctx: Contexto) -> uc.ListarCategorias:
    return _montar(uc.ListarCategorias, ctx)


def cadastrar_categoria(ctx: Contexto) -> uc.CadastrarCategoria:
    return _montar(uc.CadastrarCategoria, ctx)


def renomear_categoria(ctx: Contexto) -> uc.RenomearCategoria:
    return _montar(uc.RenomearCategoria, ctx)


def alterar_situacao_categoria(ctx: Contexto) -> uc.AlterarSituacaoCategoria:
    return _montar(uc.AlterarSituacaoCategoria, ctx)


def excluir_categoria(ctx: Contexto) -> uc.ExcluirCategoria:
    return _montar(uc.ExcluirCategoria, ctx)


def listar_itens(ctx: Contexto) -> uc.ListarItens:
    return _montar(uc.ListarItens, ctx)


def obter_item(ctx: Contexto) -> uc.ObterItem:
    return _montar(uc.ObterItem, ctx)


def cadastrar_item(ctx: Contexto) -> uc.CadastrarItem:
    return _montar(uc.CadastrarItem, ctx)


def atualizar_item(ctx: Contexto) -> uc.AtualizarItem:
    return _montar(uc.AtualizarItem, ctx)


def alterar_situacao_item(ctx: Contexto) -> uc.AlterarSituacaoItem:
    return _montar(uc.AlterarSituacaoItem, ctx)


def excluir_item(ctx: Contexto) -> uc.ExcluirItem:
    return uc.ExcluirItem(
        ctx.nova_unidade_de_trabalho,
        ctx.empresa_ativa,
        ctx.relogio,
        tuple(ctx.verificadores_de_vinculo),
    )

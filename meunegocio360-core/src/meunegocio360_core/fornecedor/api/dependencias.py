"""Montagem dos casos de uso por requisição, com injeção por construtor (RNF-BE-03)."""

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, Request

from meunegocio360_core.fornecedor.application.casos_de_uso import (
    AlterarSituacaoFornecedor,
    AtualizarFornecedor,
    CadastrarFornecedor,
    ExcluirFornecedor,
    ListarFornecedores,
    ObterFornecedor,
)
from meunegocio360_core.fornecedor.application.comum import (
    FabricaDeUnidadeDeTrabalho,
    ProvedorDeEmpresaAtiva,
)
from meunegocio360_core.fornecedor.domain.portas import VerificadorVinculoFornecedor
from meunegocio360_core.shared.relogio import Relogio


@dataclass(frozen=True)
class ContextoFornecedor:
    nova_unidade_de_trabalho: FabricaDeUnidadeDeTrabalho
    relogio: Relogio
    empresa_ativa: ProvedorDeEmpresaAtiva
    # Lista viva: os requisitos que criarem vínculos acrescentam o seu verificador (RN-04).
    verificadores_de_vinculo: Sequence[VerificadorVinculoFornecedor]


def _contexto(request: Request) -> ContextoFornecedor:
    return request.app.state.fornecedor


Contexto = Annotated[ContextoFornecedor, Depends(_contexto)]


def listar_fornecedores(ctx: Contexto) -> ListarFornecedores:
    return ListarFornecedores(ctx.nova_unidade_de_trabalho, ctx.empresa_ativa)


def obter_fornecedor(ctx: Contexto) -> ObterFornecedor:
    return ObterFornecedor(ctx.nova_unidade_de_trabalho, ctx.empresa_ativa)


def cadastrar_fornecedor(ctx: Contexto) -> CadastrarFornecedor:
    return CadastrarFornecedor(ctx.nova_unidade_de_trabalho, ctx.empresa_ativa, ctx.relogio)


def atualizar_fornecedor(ctx: Contexto) -> AtualizarFornecedor:
    return AtualizarFornecedor(ctx.nova_unidade_de_trabalho, ctx.empresa_ativa, ctx.relogio)


def alterar_situacao_fornecedor(ctx: Contexto) -> AlterarSituacaoFornecedor:
    return AlterarSituacaoFornecedor(ctx.nova_unidade_de_trabalho, ctx.empresa_ativa, ctx.relogio)


def excluir_fornecedor(ctx: Contexto) -> ExcluirFornecedor:
    return ExcluirFornecedor(
        ctx.nova_unidade_de_trabalho, ctx.empresa_ativa, tuple(ctx.verificadores_de_vinculo)
    )

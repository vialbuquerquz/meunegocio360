"""Montagem dos casos de uso por requisição, com injeção por construtor (RNF-BE-03)."""

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, Request

from meunegocio360_core.cliente.application.casos_de_uso import (
    AlterarSituacaoCliente,
    AtualizarCliente,
    CadastrarCliente,
    ExcluirCliente,
    ListarClientes,
    ObterCliente,
)
from meunegocio360_core.cliente.application.comum import (
    FabricaDeUnidadeDeTrabalho,
    ProvedorDeEmpresaAtiva,
)
from meunegocio360_core.cliente.domain.portas import VerificadorVinculoCliente
from meunegocio360_core.shared.relogio import Relogio


@dataclass(frozen=True)
class ContextoCliente:
    nova_unidade_de_trabalho: FabricaDeUnidadeDeTrabalho
    relogio: Relogio
    empresa_ativa: ProvedorDeEmpresaAtiva
    # Lista viva: os requisitos que criarem vínculos acrescentam o seu verificador (RN-06).
    verificadores_de_vinculo: Sequence[VerificadorVinculoCliente]


def _contexto(request: Request) -> ContextoCliente:
    return request.app.state.cliente


Contexto = Annotated[ContextoCliente, Depends(_contexto)]


def listar_clientes(ctx: Contexto) -> ListarClientes:
    return ListarClientes(ctx.nova_unidade_de_trabalho, ctx.empresa_ativa)


def obter_cliente(ctx: Contexto) -> ObterCliente:
    return ObterCliente(ctx.nova_unidade_de_trabalho, ctx.empresa_ativa)


def cadastrar_cliente(ctx: Contexto) -> CadastrarCliente:
    return CadastrarCliente(ctx.nova_unidade_de_trabalho, ctx.empresa_ativa, ctx.relogio)


def atualizar_cliente(ctx: Contexto) -> AtualizarCliente:
    return AtualizarCliente(ctx.nova_unidade_de_trabalho, ctx.empresa_ativa, ctx.relogio)


def alterar_situacao_cliente(ctx: Contexto) -> AlterarSituacaoCliente:
    return AlterarSituacaoCliente(ctx.nova_unidade_de_trabalho, ctx.empresa_ativa, ctx.relogio)


def excluir_cliente(ctx: Contexto) -> ExcluirCliente:
    return ExcluirCliente(
        ctx.nova_unidade_de_trabalho, ctx.empresa_ativa, tuple(ctx.verificadores_de_vinculo)
    )

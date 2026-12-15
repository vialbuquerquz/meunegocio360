"""Montagem dos casos de uso por requisição, com injeção por construtor (RNF-BE-03)."""

from collections.abc import Sequence
from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, Request

from meunegocio360_core.shared.relogio import Relogio
from meunegocio360_core.venda.application import casos_de_uso as uc
from meunegocio360_core.venda.application.comum import (
    ConsultaDeClientes,
    ConsultaDeItens,
    ConsultaDeUsuarios,
    FabricaDeUnidadeDeTrabalho,
    ProvedorDeEmpresaAtiva,
)
from meunegocio360_core.venda.domain.portas import ContasReceberDaVenda


@dataclass(frozen=True)
class ContextoVenda:
    nova_unidade_de_trabalho: FabricaDeUnidadeDeTrabalho
    relogio: Relogio
    empresa_ativa: ProvedorDeEmpresaAtiva
    clientes: ConsultaDeClientes
    itens: ConsultaDeItens
    usuarios: ConsultaDeUsuarios
    # Lista viva: RF-BE-008 acrescenta a sua implementação (RN-08).
    contas_receber: Sequence[ContasReceberDaVenda]


def _contexto(request: Request) -> ContextoVenda:
    return request.app.state.venda


Contexto = Annotated[ContextoVenda, Depends(_contexto)]


def _montar[T: uc._CasoDeUso](classe: type[T], ctx: ContextoVenda) -> T:
    return classe(
        ctx.nova_unidade_de_trabalho,
        ctx.empresa_ativa,
        ctx.relogio,
        ctx.clientes,
        ctx.itens,
        ctx.usuarios,
        tuple(ctx.contas_receber),
    )


def listar_vendas(ctx: Contexto) -> uc.ListarVendas:
    return _montar(uc.ListarVendas, ctx)


def obter_venda(ctx: Contexto) -> uc.ObterVenda:
    return _montar(uc.ObterVenda, ctx)


def criar_venda(ctx: Contexto) -> uc.CriarVenda:
    return _montar(uc.CriarVenda, ctx)


def atualizar_venda(ctx: Contexto) -> uc.AtualizarVenda:
    return _montar(uc.AtualizarVenda, ctx)


def excluir_venda(ctx: Contexto) -> uc.ExcluirVenda:
    return _montar(uc.ExcluirVenda, ctx)


def confirmar_venda(ctx: Contexto) -> uc.ConfirmarVenda:
    return _montar(uc.ConfirmarVenda, ctx)


def cancelar_venda(ctx: Contexto) -> uc.CancelarVenda:
    return _montar(uc.CancelarVenda, ctx)

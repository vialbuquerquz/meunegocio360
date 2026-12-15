"""Interface pública da feature venda para a aplicação (RNF-BE-05): monta as dependências,
registra o router, entrega os verificadores de vínculo de cliente e de item (RN-13) e expõe o
ponto de extensão ``ContasReceberDaVenda`` (RN-08), implementado por RF-BE-008."""

from dataclasses import dataclass, field

from fastapi import FastAPI

from meunegocio360_core.shared.banco import FabricaDeSessoes
from meunegocio360_core.shared.relogio import Relogio
from meunegocio360_core.venda.api import router as api
from meunegocio360_core.venda.api.dependencias import ContextoVenda
from meunegocio360_core.venda.api.problemas import registrar_traducoes
from meunegocio360_core.venda.application.comum import (
    ConsultaDeClientes,
    ConsultaDeItens,
    ConsultaDeUsuarios,
    ProvedorDeEmpresaAtiva,
)
from meunegocio360_core.venda.domain.portas import ContasReceberDaVenda
from meunegocio360_core.venda.infra.orm import mapear
from meunegocio360_core.venda.infra.repositorios import UnidadeDeTrabalhoSql
from meunegocio360_core.venda.infra.vinculos import VendaDoCliente, VendaDoItem

TAG_OPENAPI = {
    "name": api.TAG,
    "description": (
        "Registro de vendas (RF-BE-007), acessível a `ADMIN` e `OPERADOR_COMERCIAL`. A venda "
        "nasce **rascunho** (editável e excluível, sem número), é **confirmada** (recebe o "
        "número sequencial da empresa e gera as contas a receber) e pode ser **cancelada** com "
        "motivo, sem perder o histórico. Totais são calculados no servidor; valores e "
        'quantidades trafegam como texto decimal ("89.90", "2.500"). Cliente ou item usados em '
        "qualquer venda não são excluídos, só inativados."
    ),
}


@dataclass(frozen=True)
class ModuloVenda:
    verificador_de_cliente: VendaDoCliente
    verificador_de_item: VendaDoItem
    _contas_receber: list[ContasReceberDaVenda] = field(default_factory=list)

    def registrar_contas_receber(self, implementacao: ContasReceberDaVenda) -> None:
        """RN-08: RF-BE-008 registra aqui a geração e o cancelamento das contas a receber,
        sem alterar esta feature."""
        self._contas_receber.append(implementacao)


def configurar_venda(
    app: FastAPI,
    fabrica_de_sessoes: FabricaDeSessoes,
    relogio: Relogio,
    empresa_ativa: ProvedorDeEmpresaAtiva,
    clientes: ConsultaDeClientes,
    itens: ConsultaDeItens,
    usuarios: ConsultaDeUsuarios,
) -> ModuloVenda:
    mapear()

    def nova_unidade_de_trabalho() -> UnidadeDeTrabalhoSql:
        return UnidadeDeTrabalhoSql(fabrica_de_sessoes)

    modulo = ModuloVenda(
        verificador_de_cliente=VendaDoCliente(fabrica_de_sessoes),
        verificador_de_item=VendaDoItem(fabrica_de_sessoes),
    )
    app.state.venda = ContextoVenda(
        nova_unidade_de_trabalho=nova_unidade_de_trabalho,
        relogio=relogio,
        empresa_ativa=empresa_ativa,
        clientes=clientes,
        itens=itens,
        usuarios=usuarios,
        contas_receber=modulo._contas_receber,
    )
    registrar_traducoes()
    app.include_router(api.router)
    return modulo

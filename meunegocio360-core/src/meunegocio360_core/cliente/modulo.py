"""Interface pública da feature cliente para a aplicação (RNF-BE-05): monta as dependências,
registra o router e expõe o ponto de extensão ``VerificadorVinculoCliente`` (RN-06) e a consulta
pública de clientes usada pelas demais features."""

from dataclasses import dataclass, field

from fastapi import FastAPI

from meunegocio360_core.cliente.api import router as api
from meunegocio360_core.cliente.api.dependencias import ContextoCliente
from meunegocio360_core.cliente.api.problemas import registrar_traducoes
from meunegocio360_core.cliente.application.comum import ProvedorDeEmpresaAtiva
from meunegocio360_core.cliente.application.consulta_publica import ConsultaDeClientes
from meunegocio360_core.cliente.domain.portas import VerificadorVinculoCliente
from meunegocio360_core.cliente.infra.orm import mapear
from meunegocio360_core.cliente.infra.repositorios import UnidadeDeTrabalhoSql
from meunegocio360_core.shared.banco import FabricaDeSessoes
from meunegocio360_core.shared.relogio import Relogio

TAG_OPENAPI = {
    "name": api.TAG,
    "description": (
        "Cadastro de clientes (RF-BE-003), acessível a `ADMIN` e `OPERADOR_COMERCIAL`. Todo "
        "cliente pertence à **empresa ativa**, resolvida no servidor; sem empresa ativa, as "
        "operações respondem `422 COMPANY_NOT_ACTIVE`. O documento (CPF ou CNPJ) é único na "
        "empresa. Cliente com vendas ou ordens de serviço não é excluído, só inativado."
    ),
}


@dataclass(frozen=True)
class ModuloCliente:
    consulta: ConsultaDeClientes
    _verificadores: list[VerificadorVinculoCliente] = field(default_factory=list)

    def registrar_verificador_de_vinculo(self, verificador: VerificadorVinculoCliente) -> None:
        """RN-06: cada requisito que criar um vínculo com o cliente (vendas, OS) registra aqui
        a sua implementação, sem alterar esta feature. A exclusão consulta todas."""
        self._verificadores.append(verificador)


def configurar_cliente(
    app: FastAPI,
    fabrica_de_sessoes: FabricaDeSessoes,
    relogio: Relogio,
    empresa_ativa: ProvedorDeEmpresaAtiva,
) -> ModuloCliente:
    mapear()

    def nova_unidade_de_trabalho() -> UnidadeDeTrabalhoSql:
        return UnidadeDeTrabalhoSql(fabrica_de_sessoes)

    modulo = ModuloCliente(consulta=ConsultaDeClientes(nova_unidade_de_trabalho))
    app.state.cliente = ContextoCliente(
        nova_unidade_de_trabalho=nova_unidade_de_trabalho,
        relogio=relogio,
        empresa_ativa=empresa_ativa,
        verificadores_de_vinculo=modulo._verificadores,
    )
    registrar_traducoes()
    app.include_router(api.router)
    return modulo

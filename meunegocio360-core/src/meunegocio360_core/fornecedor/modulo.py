"""Interface pública da feature fornecedor para a aplicação (RNF-BE-05): monta as dependências,
registra o router e expõe o ponto de extensão ``VerificadorVinculoFornecedor`` (RN-04)."""

from dataclasses import dataclass, field

from fastapi import FastAPI

from meunegocio360_core.fornecedor.api import router as api
from meunegocio360_core.fornecedor.api.dependencias import ContextoFornecedor
from meunegocio360_core.fornecedor.api.problemas import registrar_traducoes
from meunegocio360_core.fornecedor.application.comum import ProvedorDeEmpresaAtiva
from meunegocio360_core.fornecedor.domain.portas import VerificadorVinculoFornecedor
from meunegocio360_core.fornecedor.infra.orm import mapear
from meunegocio360_core.fornecedor.infra.repositorios import UnidadeDeTrabalhoSql
from meunegocio360_core.shared.banco import FabricaDeSessoes
from meunegocio360_core.shared.relogio import Relogio

TAG_OPENAPI = {
    "name": api.TAG,
    "description": (
        "Cadastro de fornecedores (RF-BE-004), acessível a `ADMIN` e `OPERADOR_FINANCEIRO`. Todo "
        "fornecedor pertence à **empresa ativa**, resolvida no servidor; sem empresa ativa, as "
        "operações respondem `422 COMPANY_NOT_ACTIVE`. O documento (CPF ou CNPJ) é único na "
        "empresa (independente do cadastro de clientes). Fornecedor com pedidos de compra ou "
        "contas a pagar não é excluído, só inativado."
    ),
}


@dataclass(frozen=True)
class ModuloFornecedor:
    _verificadores: list[VerificadorVinculoFornecedor] = field(default_factory=list)

    def registrar_verificador_de_vinculo(self, verificador: VerificadorVinculoFornecedor) -> None:
        """RN-04: cada requisito que criar um vínculo com o fornecedor (compras, contas a pagar)
        registra aqui a sua implementação, sem alterar esta feature. A exclusão consulta todas."""
        self._verificadores.append(verificador)


def configurar_fornecedor(
    app: FastAPI,
    fabrica_de_sessoes: FabricaDeSessoes,
    relogio: Relogio,
    empresa_ativa: ProvedorDeEmpresaAtiva,
) -> ModuloFornecedor:
    mapear()

    def nova_unidade_de_trabalho() -> UnidadeDeTrabalhoSql:
        return UnidadeDeTrabalhoSql(fabrica_de_sessoes)

    modulo = ModuloFornecedor()
    app.state.fornecedor = ContextoFornecedor(
        nova_unidade_de_trabalho=nova_unidade_de_trabalho,
        relogio=relogio,
        empresa_ativa=empresa_ativa,
        verificadores_de_vinculo=modulo._verificadores,
    )
    registrar_traducoes()
    app.include_router(api.router)
    return modulo

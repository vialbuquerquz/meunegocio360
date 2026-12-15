"""Interface pública da feature catálogo para a aplicação (RNF-BE-05): monta as dependências,
registra os routers e expõe o ponto de extensão ``VerificadorVinculoItem`` (RN-09) e a consulta
pública de itens usada pelas demais features."""

from dataclasses import dataclass, field

from fastapi import FastAPI

from meunegocio360_core.catalogo.api import router as api
from meunegocio360_core.catalogo.api.dependencias import ContextoCatalogo
from meunegocio360_core.catalogo.api.problemas import registrar_traducoes
from meunegocio360_core.catalogo.application.comum import ProvedorDeEmpresaAtiva
from meunegocio360_core.catalogo.application.consulta_publica import ConsultaDeItens
from meunegocio360_core.catalogo.domain.portas import VerificadorVinculoItem
from meunegocio360_core.catalogo.infra.orm import mapear
from meunegocio360_core.catalogo.infra.repositorios import UnidadeDeTrabalhoSql
from meunegocio360_core.shared.banco import FabricaDeSessoes
from meunegocio360_core.shared.relogio import Relogio

TAGS_OPENAPI = [
    {
        "name": api.TAG_ITENS,
        "description": (
            "Catálogo único de produtos e serviços (RF-BE-005), acessível a `ADMIN` e "
            "`OPERADOR_COMERCIAL`. O `tipo` não muda depois do cadastro; o `preco` é texto "
            'decimal ("89.90"). Controle de estoque deve consultar com `tipo=PRODUTO`. Item '
            "com vendas ou compras não é excluído, só inativado."
        ),
    },
    {
        "name": api.TAG_CATEGORIAS,
        "description": (
            "Categorias do catálogo (opcionais para os itens). Nome único na empresa, sem "
            "distinguir maiúsculas e acentos. Categoria com itens não é excluída, só inativada."
        ),
    },
]


@dataclass(frozen=True)
class ModuloCatalogo:
    consulta: ConsultaDeItens
    _verificadores: list[VerificadorVinculoItem] = field(default_factory=list)

    def registrar_verificador_de_vinculo(self, verificador: VerificadorVinculoItem) -> None:
        """RN-09: cada requisito que criar um vínculo com o item (vendas, compras) registra
        aqui a sua implementação, sem alterar esta feature. A exclusão consulta todas."""
        self._verificadores.append(verificador)


def configurar_catalogo(
    app: FastAPI,
    fabrica_de_sessoes: FabricaDeSessoes,
    relogio: Relogio,
    empresa_ativa: ProvedorDeEmpresaAtiva,
) -> ModuloCatalogo:
    mapear()

    def nova_unidade_de_trabalho() -> UnidadeDeTrabalhoSql:
        return UnidadeDeTrabalhoSql(fabrica_de_sessoes)

    modulo = ModuloCatalogo(consulta=ConsultaDeItens(nova_unidade_de_trabalho))
    app.state.catalogo = ContextoCatalogo(
        nova_unidade_de_trabalho=nova_unidade_de_trabalho,
        relogio=relogio,
        empresa_ativa=empresa_ativa,
        verificadores_de_vinculo=modulo._verificadores,
    )
    registrar_traducoes()
    app.include_router(api.router_itens)
    app.include_router(api.router_categorias)
    return modulo

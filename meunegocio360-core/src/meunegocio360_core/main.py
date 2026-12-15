"""Criação da aplicação FastAPI do Núcleo.

Executar com ``uvicorn --factory meunegocio360_core.main:create_app``: a configuração é lida
(e validada) na criação, então a aplicação não sobe se faltar uma variável obrigatória.
"""

import asyncio
import contextlib
from collections.abc import AsyncIterator

from fastapi import FastAPI
from starlette.middleware.cors import CORSMiddleware

from meunegocio360_core.auth.modulo import configurar_auth
from meunegocio360_core.catalogo.modulo import TAGS_OPENAPI as TAGS_CATALOGO
from meunegocio360_core.catalogo.modulo import configurar_catalogo
from meunegocio360_core.cliente.modulo import TAG_OPENAPI as TAG_CLIENTES
from meunegocio360_core.cliente.modulo import configurar_cliente
from meunegocio360_core.empresa.modulo import TAG_OPENAPI as TAG_EMPRESA
from meunegocio360_core.empresa.modulo import configurar_empresa
from meunegocio360_core.fornecedor.modulo import TAG_OPENAPI as TAG_FORNECEDORES
from meunegocio360_core.fornecedor.modulo import configurar_fornecedor
from meunegocio360_core.shared import saude
from meunegocio360_core.shared.banco import criar_fabrica_de_sessoes
from meunegocio360_core.shared.config import Configuracao, carregar_configuracao
from meunegocio360_core.shared.correlacao import CABECALHO, CorrelacaoMiddleware
from meunegocio360_core.shared.erros import registrar_tratadores
from meunegocio360_core.shared.logs import configurar_logs
from meunegocio360_core.shared.relogio import RelogioDoSistema
from meunegocio360_core.shared.seguranca import (
    CabecalhosSegurancaMiddleware,
    ExigirAutenticacaoMiddleware,
    RotaPublica,
)
from meunegocio360_core.venda.modulo import TAG_OPENAPI as TAG_VENDAS
from meunegocio360_core.venda.modulo import configurar_venda

SWAGGER_UI = "/swagger-ui.html"
OPENAPI = "/openapi.json"


def create_app(config: Configuracao | None = None) -> FastAPI:
    config = config or carregar_configuracao()
    configurar_logs(estruturado=config.app_env != "dev")
    fabrica_de_sessoes = criar_fabrica_de_sessoes(config)

    @contextlib.asynccontextmanager
    async def ciclo_de_vida(app: FastAPI) -> AsyncIterator[None]:
        await asyncio.to_thread(modulo_auth.semear_usuarios_de_desenvolvimento, config)
        limpeza = asyncio.create_task(modulo_auth.limpar_refresh_tokens_periodicamente())
        try:
            yield
        finally:
            limpeza.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await limpeza

    # RNF-030: Swagger UI e OpenAPI somente fora de produção.
    app = FastAPI(
        title="MeuNegocio360 - Núcleo",
        version="0.1.0",
        docs_url=None if config.producao else SWAGGER_UI,
        openapi_url=None if config.producao else OPENAPI,
        redoc_url=None,
        swagger_ui_oauth2_redirect_url=None,
        openapi_tags=[TAG_EMPRESA, TAG_CLIENTES, TAG_FORNECEDORES, *TAGS_CATALOGO, TAG_VENDAS],
        lifespan=ciclo_de_vida,
    )
    app.state.fabrica_de_sessoes = fabrica_de_sessoes

    relogio = RelogioDoSistema()
    modulo_auth = configurar_auth(app, config, fabrica_de_sessoes, relogio)
    modulo_empresa = configurar_empresa(app, fabrica_de_sessoes, relogio)
    empresa_ativa = modulo_empresa.empresa_ativa
    modulo_cliente = configurar_cliente(app, fabrica_de_sessoes, relogio, empresa_ativa)
    configurar_fornecedor(app, fabrica_de_sessoes, relogio, empresa_ativa)
    modulo_catalogo = configurar_catalogo(app, fabrica_de_sessoes, relogio, empresa_ativa)
    modulo_venda = configurar_venda(
        app,
        fabrica_de_sessoes,
        relogio,
        empresa_ativa,
        clientes=modulo_cliente.consulta,
        itens=modulo_catalogo.consulta,
        usuarios=modulo_auth.consulta_de_usuarios,
    )
    # RF-BE-007 (RN-13): cliente e item usados em vendas não são excluídos, só inativados.
    modulo_cliente.registrar_verificador_de_vinculo(modulo_venda.verificador_de_cliente)
    modulo_catalogo.registrar_verificador_de_vinculo(modulo_venda.verificador_de_item)
    app.include_router(saude.router)
    registrar_tratadores(app, producao=config.producao)

    # Lista explícita do que é público (RNF-021, RNF-BE-40); todo o resto exige token.
    publicas = [RotaPublica("GET", saude.CAMINHO), *modulo_auth.rotas_publicas]
    if not config.producao:
        publicas += [RotaPublica("GET", SWAGGER_UI), RotaPublica("GET", OPENAPI)]

    # Ordem de execução (de fora para dentro): correlação -> cabeçalhos -> CORS -> autenticação.
    app.add_middleware(
        ExigirAutenticacaoMiddleware,
        verificador=modulo_auth.verificador_de_token,
        publicas=publicas,
    )
    app.add_middleware(
        CORSMiddleware,  # RNF-BE-42: origens explícitas, com credenciais, sem curinga
        allow_origins=config.cors_allowed_origins,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        allow_headers=["Authorization", "Content-Type", CABECALHO],
        expose_headers=[CABECALHO, "Retry-After", "WWW-Authenticate"],
    )
    app.add_middleware(CabecalhosSegurancaMiddleware, hsts=config.producao)
    app.add_middleware(CorrelacaoMiddleware)

    return app

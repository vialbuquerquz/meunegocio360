"""Endpoints de clientes (RF-BE-003, "Contrato da API" e "Matriz de autorização").

Routers finos (RNF-BE-01): recebem o DTO, chamam um caso de uso e devolvem o DTO. A matriz de
perfis é aplicada aqui, em cada rota (RNF-BE-47); os erros viram problem+json no tratador único.
"""

import uuid
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Query, Response, status

from meunegocio360_core.cliente.api.dependencias import (
    alterar_situacao_cliente,
    atualizar_cliente,
    cadastrar_cliente,
    excluir_cliente,
    listar_clientes,
    obter_cliente,
)
from meunegocio360_core.cliente.api.schemas import (
    ClienteAtualizacaoRequest,
    ClienteRequest,
    ClienteResponse,
    SituacaoClienteRequest,
)
from meunegocio360_core.cliente.application.casos_de_uso import (
    AlterarSituacaoCliente,
    AtualizarCliente,
    CadastrarCliente,
    ExcluirCliente,
    ListarClientes,
    ObterCliente,
)
from meunegocio360_core.cliente.domain.portas import FiltroDeClientes, Situacao
from meunegocio360_core.shared.autorizacao import exigir_perfil
from meunegocio360_core.shared.documentacao import exemplo_de_erro
from meunegocio360_core.shared.dominio import Perfil
from meunegocio360_core.shared.paginacao import (
    TAMANHO_MAXIMO,
    TAMANHO_PADRAO,
    Ordenacao,
    Paginacao,
)
from meunegocio360_core.shared.paginacao_api import PaginaResponse

PREFIXO = "/api/v1/clientes"
TAG = "Clientes"

# Matriz de autorização do RF-BE-003: OPERADOR_FINANCEIRO não acessa clientes.
router = APIRouter(
    prefix=PREFIXO,
    tags=[TAG],
    dependencies=[Depends(exigir_perfil(Perfil.ADMIN, Perfil.OPERADOR_COMERCIAL))],
)

# RNF-BE-16: o ``sort`` só aceita os campos permitidos, com direção opcional.
CampoDeOrdenacao = Literal[
    "nome", "nome,asc", "nome,desc", "criadoEm", "criadoEm,asc", "criadoEm,desc"
]


def _erro(status_http: int, code: str, descricao: str) -> dict[str, Any]:
    return exemplo_de_erro(status_http, code, descricao, PREFIXO)


_ERROS_COMUNS = {
    401: _erro(401, "UNAUTHORIZED", "Token ausente, inválido ou expirado"),
    403: _erro(403, "ACCESS_DENIED", "Perfil sem acesso a clientes (OPERADOR_FINANCEIRO)"),
    422: _erro(422, "COMPANY_NOT_ACTIVE", "Não há empresa ativa (RNF-096)"),
}
_ERRO_VALIDACAO = {400: _erro(400, "VALIDATION_ERROR", "Campos inválidos")}
_NAO_ENCONTRADO = {404: _erro(404, "CUSTOMER_NOT_FOUND", "Cliente inexistente na empresa ativa")}


@router.get(
    "",
    summary="Lista os clientes da empresa ativa",
    description="Busca `q` por **nome** (contém, sem distinguir maiúsculas e acentos) ou por "
    "**documento** (dígitos informados, com ou sem máscara). Por padrão, só clientes ativos, "
    "ordenados por nome.",
    responses={**_ERROS_COMUNS, **_ERRO_VALIDACAO},
)
def listar(
    caso_de_uso: Annotated[ListarClientes, Depends(listar_clientes)],
    q: Annotated[
        str | None, Query(max_length=150, description="Nome ou documento (com ou sem máscara).")
    ] = None,
    situacao: Annotated[Situacao, Query(description="Padrão: `ATIVO`.")] = Situacao.ATIVO,
    page: Annotated[int, Query(ge=0, description="Página, a partir de 0.")] = 0,
    size: Annotated[
        int, Query(ge=1, le=TAMANHO_MAXIMO, description="Itens por página (máximo 100).")
    ] = TAMANHO_PADRAO,
    sort: Annotated[
        CampoDeOrdenacao, Query(description="`nome` ou `criadoEm`, com `,asc` ou `,desc`.")
    ] = "nome",
) -> PaginaResponse[ClienteResponse]:
    filtro = FiltroDeClientes(
        q=(q or "").strip() or None,
        situacao=situacao,
        paginacao=Paginacao(page, size),
        ordenacao=Ordenacao.de_parametro(sort),
    )
    pagina = caso_de_uso.executar(filtro).mapear(ClienteResponse.de)
    return PaginaResponse[ClienteResponse].de(pagina)


@router.post(
    "",
    summary="Cadastra um cliente",
    description="O cliente pertence à empresa ativa (o `empresaId` nunca é enviado) e nasce "
    "ativo. O documento é único na empresa, entre clientes ativos e inativos.",
    status_code=status.HTTP_201_CREATED,
    responses={
        **_ERROS_COMUNS,
        **_ERRO_VALIDACAO,
        409: _erro(409, "CUSTOMER_DOCUMENT_DUPLICATE", "Documento já cadastrado na empresa"),
    },
)
def cadastrar(
    dados: ClienteRequest,
    resposta: Response,
    caso_de_uso: Annotated[CadastrarCliente, Depends(cadastrar_cliente)],
) -> ClienteResponse:
    cliente = caso_de_uso.executar(dados.para_dados())
    resposta.headers["Location"] = f"{PREFIXO}/{cliente.id}"
    return ClienteResponse.de(cliente)


@router.get(
    "/{cliente_id}",
    summary="Consulta um cliente",
    description="Inclui clientes inativos.",
    responses={**_ERROS_COMUNS, **_ERRO_VALIDACAO, **_NAO_ENCONTRADO},
)
def consultar(
    cliente_id: uuid.UUID,
    caso_de_uso: Annotated[ObterCliente, Depends(obter_cliente)],
) -> ClienteResponse:
    return ClienteResponse.de(caso_de_uso.executar(cliente_id))


@router.put(
    "/{cliente_id}",
    summary="Edita um cliente",
    description="Leva todos os campos e a `versao` lida (controle otimista). Tipo de pessoa e "
    "documento podem ser corrigidos.",
    responses={
        **_ERROS_COMUNS,
        **_ERRO_VALIDACAO,
        **_NAO_ENCONTRADO,
        409: _erro(409, "VERSION_CONFLICT | CUSTOMER_DOCUMENT_DUPLICATE", "Conflito"),
    },
)
def atualizar(
    cliente_id: uuid.UUID,
    dados: ClienteAtualizacaoRequest,
    caso_de_uso: Annotated[AtualizarCliente, Depends(atualizar_cliente)],
) -> ClienteResponse:
    return ClienteResponse.de(caso_de_uso.executar(cliente_id, dados.para_dados(), dados.versao))


@router.patch(
    "/{cliente_id}/situacao",
    summary="Inativa ou reativa um cliente",
    description="Idempotente: pedir a situação em que o cliente já está devolve o cliente sem "
    "alterá-lo. O cliente inativo some da listagem padrão, mas continua consultável.",
    responses={
        **_ERROS_COMUNS,
        **_ERRO_VALIDACAO,
        **_NAO_ENCONTRADO,
        409: _erro(409, "VERSION_CONFLICT", "Versão desatualizada"),
    },
)
def alterar_situacao(
    cliente_id: uuid.UUID,
    dados: SituacaoClienteRequest,
    caso_de_uso: Annotated[AlterarSituacaoCliente, Depends(alterar_situacao_cliente)],
) -> ClienteResponse:
    return ClienteResponse.de(caso_de_uso.executar(cliente_id, dados.ativo, dados.versao))


@router.delete(
    "/{cliente_id}",
    summary="Exclui um cliente sem histórico",
    description="Cliente com venda ou ordem de serviço vinculada não é excluído, só inativado: "
    "responde `422 CUSTOMER_HAS_HISTORY`.",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={
        **_ERROS_COMUNS,
        **_ERRO_VALIDACAO,
        **_NAO_ENCONTRADO,
        422: _erro(422, "CUSTOMER_HAS_HISTORY | COMPANY_NOT_ACTIVE", "Regra de negócio violada"),
    },
)
def excluir(
    cliente_id: uuid.UUID,
    caso_de_uso: Annotated[ExcluirCliente, Depends(excluir_cliente)],
) -> Response:
    caso_de_uso.executar(cliente_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

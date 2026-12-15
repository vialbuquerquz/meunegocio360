"""Endpoints da venda (RF-BE-007, "Contrato da API" e "Matriz de autorização").

Routers finos (RNF-BE-01): recebem o DTO, chamam um caso de uso e devolvem o DTO. A matriz de
perfis é aplicada aqui (RNF-BE-47); os erros viram problem+json no tratador único.
"""

import uuid
from datetime import date
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Query, Response, status

from meunegocio360_core.shared.autorizacao import exigir_perfil, principal_autenticado
from meunegocio360_core.shared.documentacao import exemplo_de_erro
from meunegocio360_core.shared.dominio import Perfil
from meunegocio360_core.shared.paginacao import TAMANHO_MAXIMO, TAMANHO_PADRAO, Ordenacao, Paginacao
from meunegocio360_core.shared.paginacao_api import PaginaResponse
from meunegocio360_core.shared.seguranca import Principal
from meunegocio360_core.venda.api import dependencias as dep
from meunegocio360_core.venda.api.schemas import (
    CancelamentoRequest,
    ConfirmacaoRequest,
    VendaAtualizacaoRequest,
    VendaRequest,
    VendaResponse,
    VendaResumoResponse,
)
from meunegocio360_core.venda.application import casos_de_uso as uc
from meunegocio360_core.venda.domain.portas import FiltroDeVendas
from meunegocio360_core.venda.domain.venda import StatusVenda

PREFIXO = "/api/v1/vendas"
TAG = "Vendas"

# Matriz de autorização do RF-BE-007: OPERADOR_FINANCEIRO não acessa vendas.
router = APIRouter(
    prefix=PREFIXO,
    tags=[TAG],
    dependencies=[Depends(exigir_perfil(Perfil.ADMIN, Perfil.OPERADOR_COMERCIAL))],
)

# RNF-BE-16: ``sort`` só com os campos permitidos.
OrdenacaoDeVendas = Literal[
    "dataVenda",
    "dataVenda,asc",
    "dataVenda,desc",
    "numero",
    "numero,asc",
    "numero,desc",
    "total",
    "total,asc",
    "total,desc",
    "criadoEm",
    "criadoEm,asc",
    "criadoEm,desc",
]
FiltroDeStatus = Literal["RASCUNHO", "CONFIRMADA", "CANCELADA", "TODAS"]
Usuario = Annotated[Principal, Depends(principal_autenticado)]

_404 = (404, "SALE_NOT_FOUND", "Venda inexistente na empresa ativa")
_409 = (409, "VERSION_CONFLICT", "Versão desatualizada")


def _erros(*extras: tuple[int, str, str]) -> dict[int, Any]:
    erros = {
        401: exemplo_de_erro(401, "UNAUTHORIZED", "Token ausente, inválido ou expirado", PREFIXO),
        403: exemplo_de_erro(
            403, "ACCESS_DENIED", "Perfil sem acesso (OPERADOR_FINANCEIRO)", PREFIXO
        ),
        422: exemplo_de_erro(422, "COMPANY_NOT_ACTIVE", "Não há empresa ativa (RNF-096)", PREFIXO),
        400: exemplo_de_erro(400, "VALIDATION_ERROR", "Campos inválidos", PREFIXO),
    }
    for status_http, code, descricao in extras:
        erros[status_http] = exemplo_de_erro(status_http, code, descricao, PREFIXO)
    return erros


@router.get(
    "",
    summary="Lista as vendas",
    description="Filtros combinados (E): `q` (número igual ou nome do cliente, sem distinguir "
    "maiúsculas e acentos), `status`, `clienteId` e o período **inclusivo** `de`/`ate` de "
    "`dataVenda`. Vendas canceladas e rascunhos aparecem com `status=TODAS` (padrão).",
    responses=_erros(),
)
def listar_vendas(
    caso_de_uso: Annotated[uc.ListarVendas, Depends(dep.listar_vendas)],
    q: Annotated[str | None, Query(max_length=150, description="Número ou cliente.")] = None,
    status_venda: Annotated[FiltroDeStatus, Query(alias="status")] = "TODAS",
    cliente_id: Annotated[uuid.UUID | None, Query(alias="clienteId")] = None,
    de: Annotated[date | None, Query(description="`AAAA-MM-DD`, inclusivo.")] = None,
    ate: Annotated[date | None, Query(description="`AAAA-MM-DD`, inclusivo.")] = None,
    page: Annotated[int, Query(ge=0, description="Página, a partir de 0.")] = 0,
    size: Annotated[int, Query(ge=1, le=TAMANHO_MAXIMO, description="Máximo 100.")] = (
        TAMANHO_PADRAO
    ),
    sort: Annotated[
        OrdenacaoDeVendas,
        Query(description="`dataVenda`, `numero`, `total` ou `criadoEm`, com `,asc`/`,desc`."),
    ] = "dataVenda,desc",
) -> PaginaResponse[VendaResumoResponse]:
    filtro = FiltroDeVendas(
        status=None if status_venda == "TODAS" else StatusVenda(status_venda),
        cliente_id=cliente_id,
        de=de,
        ate=ate,
        paginacao=Paginacao(page, size),
        ordenacao=Ordenacao.de_parametro(sort),
    )
    pagina = caso_de_uso.executar((q or "").strip() or None, filtro)
    return PaginaResponse[VendaResumoResponse].de(pagina.mapear(VendaResumoResponse.de))


@router.post(
    "",
    summary="Cria uma venda em rascunho",
    description="Os totais são calculados no servidor (quantidade vezes preço, 2 casas *half-up* "
    "por item); nunca são enviados. Sem `precoUnitario`, vale o preço atual do catálogo, e a "
    "venda guarda um *snapshot* do item.",
    status_code=status.HTTP_201_CREATED,
    responses=_erros(
        (
            422,
            "CUSTOMER_INVALID | ITEM_INVALID | SALE_TOTAL_LIMIT_EXCEEDED | COMPANY_NOT_ACTIVE",
            "Regra de negócio violada",
        )
    ),
)
def criar_venda(
    dados: VendaRequest,
    resposta: Response,
    caso_de_uso: Annotated[uc.CriarVenda, Depends(dep.criar_venda)],
) -> VendaResponse:
    venda = caso_de_uso.executar(dados.para_dados())
    resposta.headers["Location"] = f"{PREFIXO}/{venda.id}"
    return VendaResponse.de(venda)


@router.get(
    "/{venda_id}",
    summary="Consulta uma venda",
    description="Com itens, contas a receber geradas e histórico de auditoria. Inclui vendas "
    "canceladas e rascunhos.",
    responses=_erros(_404),
)
def consultar_venda(
    venda_id: uuid.UUID,
    caso_de_uso: Annotated[uc.ObterVenda, Depends(dep.obter_venda)],
) -> VendaResponse:
    return VendaResponse.de(caso_de_uso.executar(venda_id))


@router.put(
    "/{venda_id}",
    summary="Edita um rascunho",
    description="Substitui cliente, data, observação e **todos** os itens, com a `versao` lida. "
    "Venda confirmada ou cancelada responde `422 SALE_INVALID_STATUS`.",
    responses=_erros(
        _404,
        _409,
        (422, "SALE_INVALID_STATUS | CUSTOMER_INVALID | ITEM_INVALID", "Regra violada"),
    ),
)
def atualizar_venda(
    venda_id: uuid.UUID,
    dados: VendaAtualizacaoRequest,
    caso_de_uso: Annotated[uc.AtualizarVenda, Depends(dep.atualizar_venda)],
) -> VendaResponse:
    return VendaResponse.de(caso_de_uso.executar(venda_id, dados.para_dados(), dados.versao))


@router.delete(
    "/{venda_id}",
    summary="Exclui um rascunho",
    description="Somente rascunhos (sem número nem histórico) são excluídos.",
    status_code=status.HTTP_204_NO_CONTENT,
    responses=_erros(_404, (422, "SALE_INVALID_STATUS", "A venda não é rascunho")),
)
def excluir_venda(
    venda_id: uuid.UUID,
    caso_de_uso: Annotated[uc.ExcluirVenda, Depends(dep.excluir_venda)],
) -> Response:
    caso_de_uso.executar(venda_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/{venda_id}/confirmacao",
    summary="Confirma a venda",
    description="Exige ao menos 1 item, total maior que zero e cliente e itens ainda ativos. "
    "Atribui o número sequencial da empresa, registra a auditoria e gera as contas a receber "
    "(1 a 12 parcelas, a última absorve a diferença de centavos), tudo numa única transação.",
    responses=_erros(
        _404,
        _409,
        (
            422,
            "SALE_WITHOUT_ITEMS | SALE_TOTAL_ZERO | SALE_INVALID_STATUS | CUSTOMER_INVALID | "
            "ITEM_INVALID",
            "Regra violada",
        ),
    ),
)
def confirmar_venda(
    venda_id: uuid.UUID,
    dados: ConfirmacaoRequest,
    usuario: Usuario,
    caso_de_uso: Annotated[uc.ConfirmarVenda, Depends(dep.confirmar_venda)],
) -> VendaResponse:
    venda = caso_de_uso.executar(
        venda_id, dados.versao, dados.parcelas, dados.primeiro_vencimento, usuario.usuario_id
    )
    return VendaResponse.de(venda)


@router.post(
    "/{venda_id}/cancelamento",
    summary="Cancela a venda confirmada",
    description="Exige `motivo` (5 a 300 caracteres). Não apaga a venda, os itens nem o "
    "histórico, e cancela as contas a receber em aberto. Com conta paga, responde "
    "`422 SALE_HAS_PAID_RECEIVABLES`.",
    responses=_erros(
        _404,
        _409,
        (422, "SALE_INVALID_STATUS | SALE_HAS_PAID_RECEIVABLES", "Regra violada"),
    ),
)
def cancelar_venda(
    venda_id: uuid.UUID,
    dados: CancelamentoRequest,
    usuario: Usuario,
    caso_de_uso: Annotated[uc.CancelarVenda, Depends(dep.cancelar_venda)],
) -> VendaResponse:
    venda = caso_de_uso.executar(venda_id, dados.versao, dados.motivo, usuario.usuario_id)
    return VendaResponse.de(venda)

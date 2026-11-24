"""Endpoints de fornecedores (RF-BE-004, "Contrato da API" e "Matriz de autorização").

Routers finos (RNF-BE-01): recebem o DTO, chamam um caso de uso e devolvem o DTO. A matriz de
perfis é aplicada aqui, em cada rota (RNF-BE-47); os erros viram problem+json no tratador único.
"""

import uuid
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query, Response, status

from meunegocio360_core.fornecedor.api.dependencias import (
    alterar_situacao_fornecedor,
    atualizar_fornecedor,
    cadastrar_fornecedor,
    excluir_fornecedor,
    listar_fornecedores,
    obter_fornecedor,
)
from meunegocio360_core.fornecedor.api.schemas import (
    FornecedorAtualizacaoRequest,
    FornecedorRequest,
    FornecedorResponse,
    SituacaoFornecedorRequest,
)
from meunegocio360_core.fornecedor.application.casos_de_uso import (
    AlterarSituacaoFornecedor,
    AtualizarFornecedor,
    CadastrarFornecedor,
    ExcluirFornecedor,
    ListarFornecedores,
    ObterFornecedor,
)
from meunegocio360_core.fornecedor.domain.portas import FiltroDeFornecedores
from meunegocio360_core.shared.autorizacao import exigir_perfil
from meunegocio360_core.shared.documentacao import exemplo_de_erro
from meunegocio360_core.shared.dominio import Perfil
from meunegocio360_core.shared.paginacao import (
    TAMANHO_MAXIMO,
    TAMANHO_PADRAO,
    Ordenacao,
    Paginacao,
    Situacao,
)
from meunegocio360_core.shared.paginacao_api import OrdenacaoPorNomeOuCriacao, PaginaResponse

PREFIXO = "/api/v1/fornecedores"
TAG = "Fornecedores"

# Matriz de autorização do RF-BE-004 (RN-05): o inverso de clientes, OPERADOR_COMERCIAL não
# acessa fornecedores.
router = APIRouter(
    prefix=PREFIXO,
    tags=[TAG],
    dependencies=[Depends(exigir_perfil(Perfil.ADMIN, Perfil.OPERADOR_FINANCEIRO))],
)


def _erro(status_http: int, code: str, descricao: str) -> dict[str, Any]:
    return exemplo_de_erro(status_http, code, descricao, PREFIXO)


_ERROS_COMUNS = {
    401: _erro(401, "UNAUTHORIZED", "Token ausente, inválido ou expirado"),
    403: _erro(403, "ACCESS_DENIED", "Perfil sem acesso a fornecedores (OPERADOR_COMERCIAL)"),
    422: _erro(422, "COMPANY_NOT_ACTIVE", "Não há empresa ativa (RNF-096)"),
}
_ERRO_VALIDACAO = {400: _erro(400, "VALIDATION_ERROR", "Campos inválidos")}
_NAO_ENCONTRADO = {404: _erro(404, "SUPPLIER_NOT_FOUND", "Fornecedor inexistente na empresa ativa")}


@router.get(
    "",
    summary="Lista os fornecedores da empresa ativa",
    description="Busca `q` por **nome** (contém, sem distinguir maiúsculas e acentos) ou por "
    "**documento** (dígitos informados, com ou sem máscara). Por padrão, só fornecedores ativos, "
    "ordenados por nome.",
    responses={**_ERROS_COMUNS, **_ERRO_VALIDACAO},
)
def listar(
    caso_de_uso: Annotated[ListarFornecedores, Depends(listar_fornecedores)],
    q: Annotated[
        str | None, Query(max_length=150, description="Nome ou documento (com ou sem máscara).")
    ] = None,
    situacao: Annotated[Situacao, Query(description="Padrão: `ATIVO`.")] = Situacao.ATIVO,
    page: Annotated[int, Query(ge=0, description="Página, a partir de 0.")] = 0,
    size: Annotated[
        int, Query(ge=1, le=TAMANHO_MAXIMO, description="Itens por página (máximo 100).")
    ] = TAMANHO_PADRAO,
    sort: Annotated[
        OrdenacaoPorNomeOuCriacao, Query(description="`nome` ou `criadoEm`, com `,asc` ou `,desc`.")
    ] = "nome",
) -> PaginaResponse[FornecedorResponse]:
    filtro = FiltroDeFornecedores(
        q=(q or "").strip() or None,
        situacao=situacao,
        paginacao=Paginacao(page, size),
        ordenacao=Ordenacao.de_parametro(sort),
    )
    pagina = caso_de_uso.executar(filtro).mapear(FornecedorResponse.de)
    return PaginaResponse[FornecedorResponse].de(pagina)


@router.post(
    "",
    summary="Cadastra um fornecedor",
    description="O fornecedor pertence à empresa ativa (o `empresaId` nunca é enviado) e nasce "
    "ativo. O documento é único na empresa, entre fornecedores ativos e inativos.",
    status_code=status.HTTP_201_CREATED,
    responses={
        **_ERROS_COMUNS,
        **_ERRO_VALIDACAO,
        409: _erro(409, "SUPPLIER_DOCUMENT_DUPLICATE", "Documento já cadastrado na empresa"),
    },
)
def cadastrar(
    dados: FornecedorRequest,
    resposta: Response,
    caso_de_uso: Annotated[CadastrarFornecedor, Depends(cadastrar_fornecedor)],
) -> FornecedorResponse:
    fornecedor = caso_de_uso.executar(dados.para_dados())
    resposta.headers["Location"] = f"{PREFIXO}/{fornecedor.id}"
    return FornecedorResponse.de(fornecedor)


@router.get(
    "/{fornecedor_id}",
    summary="Consulta um fornecedor",
    description="Inclui fornecedores inativos.",
    responses={**_ERROS_COMUNS, **_ERRO_VALIDACAO, **_NAO_ENCONTRADO},
)
def consultar(
    fornecedor_id: uuid.UUID,
    caso_de_uso: Annotated[ObterFornecedor, Depends(obter_fornecedor)],
) -> FornecedorResponse:
    return FornecedorResponse.de(caso_de_uso.executar(fornecedor_id))


@router.put(
    "/{fornecedor_id}",
    summary="Edita um fornecedor",
    description="Leva todos os campos e a `versao` lida (controle otimista). Tipo de pessoa e "
    "documento podem ser corrigidos.",
    responses={
        **_ERROS_COMUNS,
        **_ERRO_VALIDACAO,
        **_NAO_ENCONTRADO,
        409: _erro(409, "VERSION_CONFLICT | SUPPLIER_DOCUMENT_DUPLICATE", "Conflito"),
    },
)
def atualizar(
    fornecedor_id: uuid.UUID,
    dados: FornecedorAtualizacaoRequest,
    caso_de_uso: Annotated[AtualizarFornecedor, Depends(atualizar_fornecedor)],
) -> FornecedorResponse:
    return FornecedorResponse.de(
        caso_de_uso.executar(fornecedor_id, dados.para_dados(), dados.versao)
    )


@router.patch(
    "/{fornecedor_id}/situacao",
    summary="Inativa ou reativa um fornecedor",
    description="Idempotente: pedir a situação em que o fornecedor já está devolve o "
    "fornecedor sem alterá-lo. O fornecedor inativo some da listagem padrão, mas continua "
    "consultável.",
    responses={
        **_ERROS_COMUNS,
        **_ERRO_VALIDACAO,
        **_NAO_ENCONTRADO,
        409: _erro(409, "VERSION_CONFLICT", "Versão desatualizada"),
    },
)
def alterar_situacao(
    fornecedor_id: uuid.UUID,
    dados: SituacaoFornecedorRequest,
    caso_de_uso: Annotated[AlterarSituacaoFornecedor, Depends(alterar_situacao_fornecedor)],
) -> FornecedorResponse:
    return FornecedorResponse.de(caso_de_uso.executar(fornecedor_id, dados.ativo, dados.versao))


@router.delete(
    "/{fornecedor_id}",
    summary="Exclui um fornecedor sem histórico",
    description="Fornecedor com pedido de compra ou conta a pagar vinculado não é excluído, só "
    "inativado: "
    "responde `422 SUPPLIER_HAS_HISTORY`.",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={
        **_ERROS_COMUNS,
        **_ERRO_VALIDACAO,
        **_NAO_ENCONTRADO,
        422: _erro(422, "SUPPLIER_HAS_HISTORY | COMPANY_NOT_ACTIVE", "Regra de negócio violada"),
    },
)
def excluir(
    fornecedor_id: uuid.UUID,
    caso_de_uso: Annotated[ExcluirFornecedor, Depends(excluir_fornecedor)],
) -> Response:
    caso_de_uso.executar(fornecedor_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

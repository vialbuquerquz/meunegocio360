"""Endpoints do catálogo (RF-BE-005, "Contrato da API" e "Matriz de autorização").

Routers finos (RNF-BE-01): recebem o DTO, chamam um caso de uso e devolvem o DTO. A matriz de
perfis é aplicada aqui (RNF-BE-47); os erros viram problem+json no tratador único.
"""

import uuid
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Query, Response, status

from meunegocio360_core.catalogo.api import dependencias as dep
from meunegocio360_core.catalogo.api.schemas import (
    CategoriaAtualizacaoRequest,
    CategoriaRequest,
    CategoriaResponse,
    ItemAtualizacaoRequest,
    ItemRequest,
    ItemResponse,
    SituacaoCategoriaRequest,
    SituacaoItemRequest,
)
from meunegocio360_core.catalogo.application import casos_de_uso as uc
from meunegocio360_core.catalogo.domain.catalogo import TipoItem
from meunegocio360_core.catalogo.domain.portas import FiltroDeCategorias, FiltroDeItens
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
from meunegocio360_core.shared.paginacao_api import PaginaResponse

PREFIXO_ITENS = "/api/v1/itens-catalogo"
PREFIXO_CATEGORIAS = "/api/v1/categorias"
TAG_ITENS = "Itens de catálogo"
TAG_CATEGORIAS = "Categorias"

# Matriz de autorização do RF-BE-005: OPERADOR_FINANCEIRO não acessa o catálogo.
_PERFIS = [Depends(exigir_perfil(Perfil.ADMIN, Perfil.OPERADOR_COMERCIAL))]
router_itens = APIRouter(prefix=PREFIXO_ITENS, tags=[TAG_ITENS], dependencies=_PERFIS)
router_categorias = APIRouter(
    prefix=PREFIXO_CATEGORIAS, tags=[TAG_CATEGORIAS], dependencies=_PERFIS
)

# RNF-BE-16: ``sort`` só com os campos permitidos de cada listagem.
OrdenacaoDeItens = Literal[
    "nome",
    "nome,asc",
    "nome,desc",
    "preco",
    "preco,asc",
    "preco,desc",
    "criadoEm",
    "criadoEm,asc",
    "criadoEm,desc",
]
OrdenacaoDeCategorias = Literal["nome", "nome,asc", "nome,desc"]

Pagina = Annotated[int, Query(ge=0, description="Página, a partir de 0.")]
Tamanho = Annotated[
    int, Query(ge=1, le=TAMANHO_MAXIMO, description="Itens por página (máximo 100).")
]
FiltroSituacao = Annotated[Situacao, Query(description="Padrão: `ATIVO`.")]


def _erros(prefixo: str, *extras: tuple[int, str, str]) -> dict[int, Any]:
    erros = {
        401: exemplo_de_erro(401, "UNAUTHORIZED", "Token ausente, inválido ou expirado", prefixo),
        403: exemplo_de_erro(
            403, "ACCESS_DENIED", "Perfil sem acesso (OPERADOR_FINANCEIRO)", prefixo
        ),
        422: exemplo_de_erro(422, "COMPANY_NOT_ACTIVE", "Não há empresa ativa (RNF-096)", prefixo),
        400: exemplo_de_erro(400, "VALIDATION_ERROR", "Campos inválidos", prefixo),
    }
    for status_http, code, descricao in extras:
        erros[status_http] = exemplo_de_erro(status_http, code, descricao, prefixo)
    return erros


# =========================================================================== itens

_ITEM_404 = (404, "ITEM_NOT_FOUND", "Item inexistente na empresa ativa")


@router_itens.get(
    "",
    summary="Lista os itens do catálogo",
    description="Filtros combinados (E): `q` (nome ou código, sem distinguir maiúsculas e "
    "acentos), `tipo`, `categoriaId` e `situacao`. Controle de estoque deve consultar com "
    "`tipo=PRODUTO`: serviços nunca são retornados nesse filtro.",
    responses=_erros(PREFIXO_ITENS),
)
def listar_itens(
    caso_de_uso: Annotated[uc.ListarItens, Depends(dep.listar_itens)],
    q: Annotated[str | None, Query(max_length=150, description="Nome ou código.")] = None,
    tipo: Annotated[TipoItem | None, Query(description="`PRODUTO` ou `SERVICO`.")] = None,
    categoria_id: Annotated[uuid.UUID | None, Query(alias="categoriaId")] = None,
    situacao: FiltroSituacao = Situacao.ATIVO,
    page: Pagina = 0,
    size: Tamanho = TAMANHO_PADRAO,
    sort: Annotated[
        OrdenacaoDeItens, Query(description="`nome`, `preco` ou `criadoEm`, com `,asc`/`,desc`.")
    ] = "nome",
) -> PaginaResponse[ItemResponse]:
    filtro = FiltroDeItens(
        q=(q or "").strip() or None,
        tipo=tipo,
        categoria_id=categoria_id,
        situacao=situacao,
        paginacao=Paginacao(page, size),
        ordenacao=Ordenacao.de_parametro(sort),
    )
    return PaginaResponse[ItemResponse].de(caso_de_uso.executar(filtro).mapear(ItemResponse.de))


@router_itens.post(
    "",
    summary="Cadastra um produto ou serviço",
    description="A unidade padrão é `UN` (produto) ou `H` (serviço). O `preco` é texto decimal "
    'com ponto ("89.90"). A categoria é opcional, mas, se informada, deve estar ativa.',
    status_code=status.HTTP_201_CREATED,
    responses=_erros(
        PREFIXO_ITENS,
        (409, "ITEM_CODE_DUPLICATE", "Código já usado na empresa"),
        (422, "CATEGORY_INVALID | COMPANY_NOT_ACTIVE", "Regra de negócio violada"),
    ),
)
def cadastrar_item(
    dados: ItemRequest,
    resposta: Response,
    caso_de_uso: Annotated[uc.CadastrarItem, Depends(dep.cadastrar_item)],
) -> ItemResponse:
    item = caso_de_uso.executar(dados.para_dados())
    resposta.headers["Location"] = f"{PREFIXO_ITENS}/{item.id}"
    return ItemResponse.de(item)


@router_itens.get(
    "/{item_id}",
    summary="Consulta um item",
    description="Inclui itens inativos.",
    responses=_erros(PREFIXO_ITENS, _ITEM_404),
)
def consultar_item(
    item_id: uuid.UUID,
    caso_de_uso: Annotated[uc.ObterItem, Depends(dep.obter_item)],
) -> ItemResponse:
    return ItemResponse.de(caso_de_uso.executar(item_id))


@router_itens.put(
    "/{item_id}",
    summary="Edita um item",
    description="Leva todos os campos e a `versao` lida. O `tipo` deve ser o atual: alterá-lo "
    "responde `422 ITEM_TYPE_IMMUTABLE`.",
    responses=_erros(
        PREFIXO_ITENS,
        _ITEM_404,
        (409, "VERSION_CONFLICT | ITEM_CODE_DUPLICATE", "Conflito"),
        (422, "ITEM_TYPE_IMMUTABLE | CATEGORY_INVALID | COMPANY_NOT_ACTIVE", "Regra violada"),
    ),
)
def atualizar_item(
    item_id: uuid.UUID,
    dados: ItemAtualizacaoRequest,
    caso_de_uso: Annotated[uc.AtualizarItem, Depends(dep.atualizar_item)],
) -> ItemResponse:
    return ItemResponse.de(caso_de_uso.executar(item_id, dados.para_dados(), dados.versao))


@router_itens.patch(
    "/{item_id}/situacao",
    summary="Inativa ou reativa um item",
    description="Idempotente. Item inativo some da listagem padrão, mas continua consultável.",
    responses=_erros(PREFIXO_ITENS, _ITEM_404, (409, "VERSION_CONFLICT", "Versão desatualizada")),
)
def alterar_situacao_item(
    item_id: uuid.UUID,
    dados: SituacaoItemRequest,
    caso_de_uso: Annotated[uc.AlterarSituacaoItem, Depends(dep.alterar_situacao_item)],
) -> ItemResponse:
    return ItemResponse.de(caso_de_uso.executar(item_id, dados.ativo, dados.versao))


@router_itens.delete(
    "/{item_id}",
    summary="Exclui um item sem histórico",
    description="Item com venda ou compra vinculada não é excluído, só inativado: responde "
    "`422 ITEM_HAS_HISTORY`.",
    status_code=status.HTTP_204_NO_CONTENT,
    responses=_erros(
        PREFIXO_ITENS,
        _ITEM_404,
        (422, "ITEM_HAS_HISTORY | COMPANY_NOT_ACTIVE", "Regra de negócio violada"),
    ),
)
def excluir_item(
    item_id: uuid.UUID,
    caso_de_uso: Annotated[uc.ExcluirItem, Depends(dep.excluir_item)],
) -> Response:
    caso_de_uso.executar(item_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# =========================================================================== categorias

_CATEGORIA_404 = (404, "CATEGORY_NOT_FOUND", "Categoria inexistente na empresa ativa")


@router_categorias.get(
    "",
    summary="Lista as categorias",
    description="Busca `q` por nome, sem distinguir maiúsculas e acentos.",
    responses=_erros(PREFIXO_CATEGORIAS),
)
def listar_categorias(
    caso_de_uso: Annotated[uc.ListarCategorias, Depends(dep.listar_categorias)],
    q: Annotated[str | None, Query(max_length=80, description="Nome.")] = None,
    situacao: FiltroSituacao = Situacao.ATIVO,
    page: Pagina = 0,
    size: Tamanho = TAMANHO_PADRAO,
    sort: Annotated[OrdenacaoDeCategorias, Query(description="`nome`.")] = "nome",
) -> PaginaResponse[CategoriaResponse]:
    filtro = FiltroDeCategorias(
        q=(q or "").strip() or None,
        situacao=situacao,
        paginacao=Paginacao(page, size),
        ordenacao=Ordenacao.de_parametro(sort),
    )
    pagina = caso_de_uso.executar(filtro).mapear(CategoriaResponse.de)
    return PaginaResponse[CategoriaResponse].de(pagina)


@router_categorias.post(
    "",
    summary="Cadastra uma categoria",
    description="O nome é único na empresa, sem distinguir maiúsculas e acentos.",
    status_code=status.HTTP_201_CREATED,
    responses=_erros(
        PREFIXO_CATEGORIAS, (409, "CATEGORY_NAME_DUPLICATE", "Nome já usado na empresa")
    ),
)
def cadastrar_categoria(
    dados: CategoriaRequest,
    resposta: Response,
    caso_de_uso: Annotated[uc.CadastrarCategoria, Depends(dep.cadastrar_categoria)],
) -> CategoriaResponse:
    categoria = caso_de_uso.executar(dados.nome)
    resposta.headers["Location"] = f"{PREFIXO_CATEGORIAS}/{categoria.id}"
    return CategoriaResponse.de(categoria)


@router_categorias.put(
    "/{categoria_id}",
    summary="Renomeia uma categoria",
    description="Exige a `versao` lida.",
    responses=_erros(
        PREFIXO_CATEGORIAS,
        _CATEGORIA_404,
        (409, "VERSION_CONFLICT | CATEGORY_NAME_DUPLICATE", "Conflito"),
    ),
)
def renomear_categoria(
    categoria_id: uuid.UUID,
    dados: CategoriaAtualizacaoRequest,
    caso_de_uso: Annotated[uc.RenomearCategoria, Depends(dep.renomear_categoria)],
) -> CategoriaResponse:
    return CategoriaResponse.de(caso_de_uso.executar(categoria_id, dados.nome, dados.versao))


@router_categorias.patch(
    "/{categoria_id}/situacao",
    summary="Inativa ou reativa uma categoria",
    description="Idempotente. Inativar não altera os itens que usam a categoria; ela só deixa de "
    "aceitar novas associações.",
    responses=_erros(
        PREFIXO_CATEGORIAS, _CATEGORIA_404, (409, "VERSION_CONFLICT", "Versão desatualizada")
    ),
)
def alterar_situacao_categoria(
    categoria_id: uuid.UUID,
    dados: SituacaoCategoriaRequest,
    caso_de_uso: Annotated[uc.AlterarSituacaoCategoria, Depends(dep.alterar_situacao_categoria)],
) -> CategoriaResponse:
    return CategoriaResponse.de(caso_de_uso.executar(categoria_id, dados.ativo, dados.versao))


@router_categorias.delete(
    "/{categoria_id}",
    summary="Exclui uma categoria sem itens",
    description="Categoria com itens vinculados (ativos ou inativos) não é excluída: responde "
    "`422 CATEGORY_IN_USE`, com a quantidade de itens no `detail`.",
    status_code=status.HTTP_204_NO_CONTENT,
    responses=_erros(
        PREFIXO_CATEGORIAS,
        _CATEGORIA_404,
        (422, "CATEGORY_IN_USE | COMPANY_NOT_ACTIVE", "Regra de negócio violada"),
    ),
)
def excluir_categoria(
    categoria_id: uuid.UUID,
    caso_de_uso: Annotated[uc.ExcluirCategoria, Depends(dep.excluir_categoria)],
) -> Response:
    caso_de_uso.executar(categoria_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

"""DTOs de entrada e saída do catálogo (RNF-BE-02, RNF-BE-11, RNF-033).

O ``preco`` entra e sai como texto decimal (nunca ``float``), e o ``estoque_minimo`` não
aparece em nenhum DTO (RN-07). Mensagens em português; o campo do erro usa o nome do contrato.
"""

import re
import uuid
from datetime import UTC, datetime
from decimal import Decimal
from typing import Annotated

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    WithJsonSchema,
    field_serializer,
    field_validator,
)
from pydantic.alias_generators import to_camel

from meunegocio360_core.catalogo.application.comum import CategoriaResumo, ItemResumo
from meunegocio360_core.catalogo.domain.catalogo import DadosDoItem, TipoItem
from meunegocio360_core.shared.validacao import texto_opcional
from meunegocio360_core.shared.valores import decimal_monetario, formatar_monetario

PRECO_MAXIMO = Decimal("9999999999.99")  # DECIMAL(12,2)
_UNIDADE = re.compile(r"^[A-Z0-9]{1,6}$")


def _em_utc(instante: datetime) -> str:
    """RNF-033: ISO 8601 em UTC (``2026-11-18T14:30:00Z``)."""
    return instante.astimezone(UTC).isoformat().replace("+00:00", "Z")


def _nome(valor: str, minimo: int, maximo: int) -> str:
    valor = valor.strip()
    if not minimo <= len(valor) <= maximo:
        raise ValueError(f"deve ter entre {minimo} e {maximo} caracteres")
    return valor


class _ModeloApi(BaseModel):
    """JSON em camelCase (RNF-BE-11)."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class _SituacaoRequest(_ModeloApi):
    model_config = ConfigDict(json_schema_extra={"examples": [{"ativo": False, "versao": 2}]})

    ativo: bool
    versao: int = Field(ge=0)


# =========================================================================== categorias


class CategoriaRequest(_ModeloApi):
    """Corpo do ``POST /categorias``."""

    model_config = ConfigDict(json_schema_extra={"examples": [{"nome": "Informática"}]})

    nome: str = Field(description="Obrigatório, de 2 a 80 caracteres; único na empresa.")

    @field_validator("nome")
    @classmethod
    def _validar_nome(cls, valor: str) -> str:
        return _nome(valor, 2, 80)


class CategoriaAtualizacaoRequest(CategoriaRequest):
    """Corpo do ``PUT /categorias/{id}``: o novo nome e a ``versao`` lida."""

    model_config = ConfigDict(
        json_schema_extra={"examples": [{"nome": "Informática e acessórios", "versao": 0}]}
    )

    versao: int = Field(ge=0, description="Versão lida (controle otimista).")


class SituacaoCategoriaRequest(_SituacaoRequest):
    """Corpo do ``PATCH /categorias/{id}/situacao``."""


class CategoriaResponse(_ModeloApi):
    id: uuid.UUID
    nome: str
    ativo: bool
    criado_em: datetime
    atualizado_em: datetime
    versao: int

    @field_serializer("criado_em", "atualizado_em")
    def _instante(self, instante: datetime) -> str:
        return _em_utc(instante)

    @classmethod
    def de(cls, c: CategoriaResumo) -> "CategoriaResponse":
        return cls(
            id=c.id,
            nome=c.nome,
            ativo=c.ativo,
            criado_em=c.criado_em,
            atualizado_em=c.atualizado_em,
            versao=c.versao,
        )


# =========================================================================== itens


class ItemRequest(_ModeloApi):
    """Corpo do ``POST /itens-catalogo``."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "tipo": "PRODUTO",
                    "codigo": "MSE-01",
                    "nome": "Mouse sem fio",
                    "descricao": "Mouse óptico sem fio, 1600 dpi",
                    "unidade": "UN",
                    "preco": "89.90",
                    "categoriaId": None,
                }
            ]
        }
    )

    tipo: TipoItem = Field(description="`PRODUTO` ou `SERVICO`. Não pode mudar depois.")
    codigo: str | None = Field(default=None, description="Opcional, até 40; único na empresa.")
    nome: str = Field(description="Obrigatório, de 2 a 150 caracteres.")
    descricao: str | None = Field(default=None, description="Opcional, até 500 caracteres.")
    unidade: str | None = Field(
        default=None,
        description="1 a 6 letras maiúsculas ou dígitos. Padrão: `UN` (produto) e `H` (serviço).",
    )
    # O validador ``before`` recebe o valor cru e recusa números JSON (RNF-033); no OpenAPI o
    # campo aparece como texto.
    preco: Annotated[Decimal, WithJsonSchema({"type": "string", "example": "89.90"})] = Field(
        description='Texto decimal com ponto e até 2 casas ("89.90"); de 0 a 9999999999.99.',
    )
    categoria_id: uuid.UUID | None = Field(
        default=None, description="Opcional; categoria ativa da empresa."
    )

    @field_validator("codigo")
    @classmethod
    def _validar_codigo(cls, valor: str | None) -> str | None:
        valor = texto_opcional(valor)
        if valor is not None and len(valor) > 40:
            raise ValueError("deve ter no máximo 40 caracteres")
        return valor

    @field_validator("nome")
    @classmethod
    def _validar_nome(cls, valor: str) -> str:
        return _nome(valor, 2, 150)

    @field_validator("descricao")
    @classmethod
    def _validar_descricao(cls, valor: str | None) -> str | None:
        valor = texto_opcional(valor)
        if valor is not None and len(valor) > 500:
            raise ValueError("deve ter no máximo 500 caracteres")
        return valor

    @field_validator("unidade")
    @classmethod
    def _validar_unidade(cls, valor: str | None) -> str | None:
        valor = texto_opcional(valor)
        if valor is not None and not _UNIDADE.match(valor):
            raise ValueError("deve ter de 1 a 6 letras maiúsculas ou dígitos (ex.: UN, H, KG)")
        return valor

    @field_validator("preco", mode="before")
    @classmethod
    def _validar_preco(cls, valor: object) -> Decimal:
        # RN-03: obrigatório, decimal em texto com até 2 casas, não negativo e com limite.
        preco = decimal_monetario(valor)
        if preco < 0:
            raise ValueError("não pode ser negativo")
        if preco > PRECO_MAXIMO:
            raise ValueError("deve ser no máximo 9999999999.99")
        return preco

    def para_dados(self) -> DadosDoItem:
        return DadosDoItem(
            tipo=self.tipo,
            nome=self.nome,
            preco=self.preco,
            codigo=self.codigo,
            descricao=self.descricao,
            unidade=self.unidade,
            categoria_id=self.categoria_id,
        )


class ItemAtualizacaoRequest(ItemRequest):
    """Corpo do ``PUT /itens-catalogo/{id}``: todos os campos e a ``versao`` lida."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "tipo": "PRODUTO",
                    "codigo": "MSE-01",
                    "nome": "Mouse sem fio",
                    "unidade": "UN",
                    "preco": "79.90",
                    "categoriaId": None,
                    "versao": 0,
                }
            ]
        }
    )

    versao: int = Field(ge=0, description="Versão lida (controle otimista).")


class SituacaoItemRequest(_SituacaoRequest):
    """Corpo do ``PATCH /itens-catalogo/{id}/situacao``."""


class CategoriaDoItem(_ModeloApi):
    id: uuid.UUID
    nome: str


class ItemResponse(_ModeloApi):
    """Item devolvido pela API. Sem ``estoqueMinimo`` (RN-07)."""

    id: uuid.UUID
    tipo: TipoItem
    codigo: str | None
    nome: str
    descricao: str | None
    unidade: str
    preco: str = Field(json_schema_extra={"example": "89.90"})
    categoria: CategoriaDoItem | None
    ativo: bool
    criado_em: datetime
    atualizado_em: datetime
    versao: int

    @field_serializer("criado_em", "atualizado_em")
    def _instante(self, instante: datetime) -> str:
        return _em_utc(instante)

    @classmethod
    def de(cls, i: ItemResumo) -> "ItemResponse":
        categoria = (
            CategoriaDoItem(id=i.categoria_id, nome=i.categoria_nome)
            if i.categoria_id is not None and i.categoria_nome is not None
            else None
        )
        return cls(
            id=i.id,
            tipo=i.tipo,
            codigo=i.codigo,
            nome=i.nome,
            descricao=i.descricao,
            unidade=i.unidade,
            preco=formatar_monetario(i.preco),
            categoria=categoria,
            ativo=i.ativo,
            criado_em=i.criado_em,
            atualizado_em=i.atualizado_em,
            versao=i.versao,
        )

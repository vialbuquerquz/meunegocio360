"""DTOs de entrada e saída da venda (RNF-BE-02, RNF-BE-11, RNF-033).

Quantidades e valores entram e saem como texto decimal (nunca ``float``): quantidade com até 3
casas (``"2.500"``) e valores com 2 (``"89.90"``). Os totais só saem: o cliente nunca os envia
(RN-04). Mensagens em português; o campo do erro usa o nome do contrato, com o índice da linha
(``itens[1].quantidade``).
"""

import re
import uuid
from datetime import UTC, date, datetime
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

from meunegocio360_core.shared.validacao import texto_opcional
from meunegocio360_core.shared.valores import decimal_monetario, formatar_monetario
from meunegocio360_core.venda.application.comum import (
    ClienteDaVenda,
    DadosDaVenda,
    EventoDoHistorico,
    ItemDaVendaResumo,
    LinhaPedida,
    UsuarioDaVenda,
    VendaDetalhe,
    VendaResumo,
)
from meunegocio360_core.venda.domain.parcelas import PARCELAS_MAXIMAS
from meunegocio360_core.venda.domain.portas import ContaDaVenda
from meunegocio360_core.venda.domain.venda import (
    ITENS_MAXIMOS,
    QUANTIDADE_MAXIMA,
    VALOR_MAXIMO,
    StatusVenda,
)

_QUANTIDADE = re.compile(r"^-?\d+(\.\d{1,3})?$")
_TRES_CASAS = Decimal("0.001")


def _em_utc(instante: datetime | None) -> str | None:
    """RNF-033: ISO 8601 em UTC (``2026-12-10T14:30:00Z``)."""
    if instante is None:
        return None
    return instante.astimezone(UTC).isoformat().replace("+00:00", "Z")


def _texto(valor: str, minimo: int, maximo: int) -> str:
    valor = valor.strip()
    if not minimo <= len(valor) <= maximo:
        raise ValueError(f"deve ter entre {minimo} e {maximo} caracteres")
    return valor


class _ModeloApi(BaseModel):
    """JSON em camelCase (RNF-BE-11)."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


# =========================================================================== entrada


class ItemDaVendaRequest(_ModeloApi):
    item_catalogo_id: uuid.UUID = Field(description="Item ativo do catálogo da empresa.")
    quantidade: Annotated[Decimal, WithJsonSchema({"type": "string", "example": "2.500"})] = Field(
        description='Texto decimal com ponto e até 3 casas ("2.500"), maior que zero e no '
        "máximo 999999.999 (serviços aceitam horas fracionadas)."
    )
    preco_unitario: Annotated[
        Decimal | None, WithJsonSchema({"type": "string", "example": "89.90"})
    ] = Field(
        default=None,
        description='Opcional. Texto decimal com até 2 casas ("89.90"), de 0 a 9999999999.99. '
        "Padrão: o preço atual do item no catálogo.",
    )

    @field_validator("quantidade", mode="before")
    @classmethod
    def _validar_quantidade(cls, valor: object) -> Decimal:
        # RN-03; o validador ``before`` recebe o valor cru e recusa números JSON (RNF-033).
        if not isinstance(valor, str) or not _QUANTIDADE.match(valor.strip()):
            raise ValueError('deve ser um decimal com ponto e até 3 casas, por exemplo "2.500"')
        quantidade = Decimal(valor.strip())
        if quantidade <= 0:
            raise ValueError("deve ser maior que zero")
        if quantidade > QUANTIDADE_MAXIMA:
            raise ValueError("deve ser no máximo 999999.999")
        return quantidade

    @field_validator("preco_unitario", mode="before")
    @classmethod
    def _validar_preco(cls, valor: object) -> Decimal | None:
        if valor is None:
            return None
        preco = decimal_monetario(valor)
        if preco < 0:
            raise ValueError("não pode ser negativo")
        if preco > VALOR_MAXIMO:
            raise ValueError("deve ser no máximo 9999999999.99")
        return preco

    def para_linha(self) -> LinhaPedida:
        return LinhaPedida(self.item_catalogo_id, self.quantidade, self.preco_unitario)


class VendaRequest(_ModeloApi):
    """Corpo do ``POST /vendas`` (cria um rascunho)."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "clienteId": "6c1f0a52-3b7e-4f0e-9a3e-2f7a1d5b8c90",
                    "dataVenda": "2026-12-10",
                    "observacao": "Entrega na loja",
                    "itens": [
                        {
                            "itemCatalogoId": "9d3e7c10-5c2a-4a8e-8d1b-3a9f6e2b7c44",
                            "quantidade": "2.500",
                            "precoUnitario": "89.90",
                        }
                    ],
                }
            ]
        }
    )

    cliente_id: uuid.UUID = Field(description="Cliente ativo da empresa.")
    data_venda: date | None = Field(
        default=None, description="`AAAA-MM-DD`. Padrão: hoje, no fuso da empresa."
    )
    observacao: str | None = Field(default=None, description="Opcional, até 500 caracteres.")
    itens: list[ItemDaVendaRequest] = Field(
        default_factory=list,
        description="De 0 a 100 linhas; o mesmo item pode aparecer mais de uma vez. O rascunho "
        "pode ser salvo sem itens, mas a confirmação exige ao menos um.",
    )

    @field_validator("observacao")
    @classmethod
    def _validar_observacao(cls, valor: str | None) -> str | None:
        valor = texto_opcional(valor)
        if valor is not None and len(valor) > 500:
            raise ValueError("deve ter no máximo 500 caracteres")
        return valor

    @field_validator("itens")
    @classmethod
    def _validar_itens(cls, valor: list[ItemDaVendaRequest]) -> list[ItemDaVendaRequest]:
        if len(valor) > ITENS_MAXIMOS:
            raise ValueError("a venda pode ter no máximo 100 itens")
        return valor

    def para_dados(self) -> DadosDaVenda:
        return DadosDaVenda(
            cliente_id=self.cliente_id,
            data_venda=self.data_venda,
            observacao=self.observacao,
            itens=[item.para_linha() for item in self.itens],
        )


class VendaAtualizacaoRequest(VendaRequest):
    """Corpo do ``PUT /vendas/{id}``: todos os campos (os itens são substituídos) e a ``versao``."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "clienteId": "6c1f0a52-3b7e-4f0e-9a3e-2f7a1d5b8c90",
                    "dataVenda": "2026-12-10",
                    "observacao": None,
                    "itens": [
                        {
                            "itemCatalogoId": "9d3e7c10-5c2a-4a8e-8d1b-3a9f6e2b7c44",
                            "quantidade": "1",
                        }
                    ],
                    "versao": 0,
                }
            ]
        }
    )

    versao: int = Field(ge=0, description="Versão lida (controle otimista).")


class ConfirmacaoRequest(_ModeloApi):
    """Corpo do ``POST /vendas/{id}/confirmacao``."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [{"versao": 1, "parcelas": 3, "primeiroVencimento": "2027-01-10"}]
        }
    )

    versao: int = Field(ge=0, description="Versão lida (controle otimista).")
    parcelas: int = Field(
        default=1, ge=1, le=PARCELAS_MAXIMAS, description="De 1 a 12 contas a receber."
    )
    primeiro_vencimento: date | None = Field(
        default=None, description="`AAAA-MM-DD`, não anterior à data da venda. Padrão: ela."
    )


class CancelamentoRequest(_ModeloApi):
    """Corpo do ``POST /vendas/{id}/cancelamento``."""

    model_config = ConfigDict(
        json_schema_extra={"examples": [{"versao": 2, "motivo": "Cliente desistiu da compra"}]}
    )

    versao: int = Field(ge=0, description="Versão lida (controle otimista).")
    motivo: str = Field(description="Obrigatório, de 5 a 300 caracteres.")

    @field_validator("motivo")
    @classmethod
    def _validar_motivo(cls, valor: str) -> str:
        return _texto(valor, 5, 300)


# =========================================================================== saída


class ClienteDaVendaResponse(_ModeloApi):
    id: uuid.UUID
    nome: str
    documento: str

    @classmethod
    def de(cls, c: ClienteDaVenda) -> "ClienteDaVendaResponse":
        return cls(id=c.id, nome=c.nome, documento=c.documento)


class UsuarioResponse(_ModeloApi):
    id: uuid.UUID
    nome: str

    @classmethod
    def de(cls, u: UsuarioDaVenda | None) -> "UsuarioResponse | None":
        return cls(id=u.id, nome=u.nome) if u is not None else None


class ItemDaVendaResponse(_ModeloApi):
    id: uuid.UUID
    item_catalogo_id: uuid.UUID
    codigo: str | None
    nome: str
    tipo: str
    unidade: str
    quantidade: str = Field(json_schema_extra={"example": "2.500"})
    preco_unitario: str = Field(json_schema_extra={"example": "89.90"})
    total: str = Field(json_schema_extra={"example": "224.75"})

    @classmethod
    def de(cls, i: ItemDaVendaResumo) -> "ItemDaVendaResponse":
        return cls(
            id=i.id,
            item_catalogo_id=i.item_catalogo_id,
            codigo=i.codigo,
            nome=i.nome,
            tipo=i.tipo,
            unidade=i.unidade,
            quantidade=str(i.quantidade.quantize(_TRES_CASAS)),
            preco_unitario=formatar_monetario(i.preco_unitario),
            total=formatar_monetario(i.total),
        )


class ContaReceberResponse(_ModeloApi):
    """Resumo da conta gerada (nunca dados de pagamento)."""

    id: uuid.UUID
    parcela: int
    total_parcelas: int
    valor: str
    vencimento: date

    @classmethod
    def de(cls, c: ContaDaVenda) -> "ContaReceberResponse":
        return cls(
            id=c.id,
            parcela=c.parcela,
            total_parcelas=c.total_parcelas,
            valor=formatar_monetario(c.valor),
            vencimento=c.vencimento,
        )


class EventoResponse(_ModeloApi):
    acao: str
    usuario: str
    ocorrido_em: datetime
    detalhe: str | None

    @field_serializer("ocorrido_em")
    def _instante(self, instante: datetime) -> str | None:
        return _em_utc(instante)

    @classmethod
    def de(cls, e: EventoDoHistorico) -> "EventoResponse":
        return cls(acao=e.acao, usuario=e.usuario, ocorrido_em=e.ocorrido_em, detalhe=e.detalhe)


class VendaResponse(_ModeloApi):
    """Venda completa: itens, contas a receber geradas e histórico em ordem cronológica."""

    id: uuid.UUID
    numero: int | None
    status: StatusVenda
    cliente: ClienteDaVendaResponse
    data_venda: date
    observacao: str | None
    itens: list[ItemDaVendaResponse]
    total: str = Field(json_schema_extra={"example": "224.75"})
    confirmada_em: datetime | None
    confirmada_por: UsuarioResponse | None
    cancelada_em: datetime | None
    cancelada_por: UsuarioResponse | None
    motivo_cancelamento: str | None
    contas_receber: list[ContaReceberResponse]
    historico: list[EventoResponse]
    criado_em: datetime
    atualizado_em: datetime
    versao: int

    @field_serializer("confirmada_em", "cancelada_em", "criado_em", "atualizado_em")
    def _instante(self, instante: datetime | None) -> str | None:
        return _em_utc(instante)

    @classmethod
    def de(cls, v: VendaDetalhe) -> "VendaResponse":
        return cls(
            id=v.id,
            numero=v.numero,
            status=v.status,
            cliente=ClienteDaVendaResponse.de(v.cliente),
            data_venda=v.data_venda,
            observacao=v.observacao,
            itens=[ItemDaVendaResponse.de(i) for i in v.itens],
            total=formatar_monetario(v.total),
            confirmada_em=v.confirmada_em,
            confirmada_por=UsuarioResponse.de(v.confirmada_por),
            cancelada_em=v.cancelada_em,
            cancelada_por=UsuarioResponse.de(v.cancelada_por),
            motivo_cancelamento=v.motivo_cancelamento,
            contas_receber=[ContaReceberResponse.de(c) for c in v.contas_receber],
            historico=[EventoResponse.de(e) for e in v.historico],
            criado_em=v.criado_em,
            atualizado_em=v.atualizado_em,
            versao=v.versao,
        )


class VendaResumoResponse(_ModeloApi):
    """Linha da listagem (sem itens, contas e histórico; use ``GET /vendas/{id}``)."""

    id: uuid.UUID
    numero: int | None
    status: StatusVenda
    cliente: ClienteDaVendaResponse
    data_venda: date
    total: str = Field(json_schema_extra={"example": "224.75"})
    quantidade_itens: int
    criado_em: datetime
    atualizado_em: datetime
    versao: int

    @field_serializer("criado_em", "atualizado_em")
    def _instante(self, instante: datetime) -> str | None:
        return _em_utc(instante)

    @classmethod
    def de(cls, v: VendaResumo) -> "VendaResumoResponse":
        return cls(
            id=v.id,
            numero=v.numero,
            status=v.status,
            cliente=ClienteDaVendaResponse.de(v.cliente),
            data_venda=v.data_venda,
            total=formatar_monetario(v.total),
            quantidade_itens=v.quantidade_itens,
            criado_em=v.criado_em,
            atualizado_em=v.atualizado_em,
            versao=v.versao,
        )

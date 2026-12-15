"""Entidades da venda (RF-BE-007): a venda e as linhas de itens, com a máquina de estados
``RASCUNHO → CONFIRMADA → CANCELADA`` (RN-06) e o cálculo dos totais (RN-04).

Os totais são calculados SOMENTE aqui, a partir de quantidade e preço de cada linha; o cliente
da API nunca os envia. Valores são ``Decimal`` (nunca ``float``, RNF-033).
"""

import uuid
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal
from enum import StrEnum

from meunegocio360_core.shared.dominio import VersaoDesatualizadaError
from meunegocio360_core.shared.valores import arredondar_monetario
from meunegocio360_core.venda.domain.erros import (
    LimiteDeTotalExcedidoError,
    StatusInvalidoError,
    VendaComTotalZeroError,
    VendaSemItensError,
)

VALOR_MAXIMO = Decimal("9999999999.99")  # NUMERIC(12,2)
QUANTIDADE_MAXIMA = Decimal("999999.999")  # NUMERIC(9,3)
ITENS_MAXIMOS = 100


class StatusVenda(StrEnum):
    RASCUNHO = "RASCUNHO"
    CONFIRMADA = "CONFIRMADA"
    CANCELADA = "CANCELADA"


@dataclass(frozen=True)
class ItemDoCatalogo:
    """*Snapshot* do item de catálogo no momento da inclusão na venda (RN-05)."""

    id: uuid.UUID
    codigo: str | None
    nome: str
    tipo: str
    unidade: str
    preco: Decimal


@dataclass(frozen=True)
class LinhaDaVenda:
    """Uma linha pedida: o item (já validado e com o seu *snapshot*), a quantidade e o preço
    praticado (o do catálogo, quando não informado)."""

    item: ItemDoCatalogo
    quantidade: Decimal
    preco_unitario: Decimal


def calcular_total_da_linha(quantidade: Decimal, preco_unitario: Decimal) -> Decimal:
    """RN-04: ``quantidade * preço``, arredondado a 2 casas *half-up* por linha."""
    total = arredondar_monetario(quantidade * preco_unitario)
    if total > VALOR_MAXIMO:
        raise LimiteDeTotalExcedidoError
    return total


class ItemVenda:
    """Linha da venda. Guarda o *snapshot* do catálogo: mudanças posteriores no item (preço,
    nome, inativação) não alteram vendas existentes (RN-05)."""

    versao: int

    def __init__(
        self,
        *,
        id: uuid.UUID,
        empresa_id: uuid.UUID,
        ordem: int,
        linha: LinhaDaVenda,
        criado_em: datetime,
    ) -> None:
        self.id = id
        self.empresa_id = empresa_id
        self.ordem = ordem
        self.item_catalogo_id = linha.item.id
        self.codigo = linha.item.codigo
        self.nome = linha.item.nome
        self.tipo = linha.item.tipo
        self.unidade = linha.item.unidade
        self.quantidade = linha.quantidade
        self.preco_unitario = linha.preco_unitario
        self.total = calcular_total_da_linha(linha.quantidade, linha.preco_unitario)
        self.criado_em = criado_em
        self.atualizado_em = criado_em

    def __repr__(self) -> str:
        return f"ItemVenda(id={self.id}, ordem={self.ordem})"


class Venda:
    # Atribuída pelo mapeamento (controle otimista, RNF-BE-22): 0 na criação.
    versao: int
    itens: list[ItemVenda]

    def __init__(
        self,
        *,
        id: uuid.UUID,
        empresa_id: uuid.UUID,
        cliente_id: uuid.UUID,
        data_venda: date,
        observacao: str | None,
        criado_em: datetime,
    ) -> None:
        self.id = id
        self.empresa_id = empresa_id
        self.cliente_id = cliente_id
        self.data_venda = data_venda
        self.observacao = observacao
        self.status = StatusVenda.RASCUNHO
        self.numero: int | None = None
        self.total = Decimal("0.00")
        self.itens = []
        self.confirmada_em: datetime | None = None
        self.confirmada_por: uuid.UUID | None = None
        self.cancelada_em: datetime | None = None
        self.cancelada_por: uuid.UUID | None = None
        self.motivo_cancelamento: str | None = None
        self.criado_em = criado_em
        self.atualizado_em = criado_em

    # ------------------------------------------------------------------ rascunho

    @classmethod
    def criar_rascunho(
        cls,
        empresa_id: uuid.UUID,
        cliente_id: uuid.UUID,
        data_venda: date,
        observacao: str | None,
        linhas: Sequence[LinhaDaVenda],
        agora: datetime,
    ) -> "Venda":
        """RN-01: pertence à empresa ativa. Nasce ``RASCUNHO``, sem número (RN-09)."""
        venda = cls(
            id=uuid.uuid4(),
            empresa_id=empresa_id,
            cliente_id=cliente_id,
            data_venda=data_venda,
            observacao=observacao,
            criado_em=agora,
        )
        venda._substituir_itens(linhas, agora)
        return venda

    def editar(
        self,
        cliente_id: uuid.UUID,
        data_venda: date,
        observacao: str | None,
        linhas: Sequence[LinhaDaVenda],
        agora: datetime,
    ) -> None:
        """``PUT``: só em rascunho; substitui todos os itens (RN-06)."""
        self._exigir(StatusVenda.RASCUNHO)
        self.cliente_id = cliente_id
        self.data_venda = data_venda
        self.observacao = observacao
        self._substituir_itens(linhas, agora)
        self.atualizado_em = agora

    def conferir_rascunho(self) -> None:
        """Só rascunhos são editados ou excluídos; venda confirmada ou cancelada é histórico
        (RN-06)."""
        self._exigir(StatusVenda.RASCUNHO)

    def _substituir_itens(self, linhas: Sequence[LinhaDaVenda], agora: datetime) -> None:
        itens = [
            ItemVenda(
                id=uuid.uuid4(), empresa_id=self.empresa_id, ordem=i, linha=linha, criado_em=agora
            )
            for i, linha in enumerate(linhas)
        ]
        total = sum((item.total for item in itens), Decimal("0.00"))
        if total > VALOR_MAXIMO:
            raise LimiteDeTotalExcedidoError
        self.itens.clear()
        self.itens.extend(itens)
        self.total = total

    # ------------------------------------------------------------------ transições

    def conferir_versao(self, versao: int) -> None:
        """RNF-BE-28: a alteração só vale sobre a versão lida por quem a envia."""
        if versao != self.versao:
            raise VersaoDesatualizadaError

    def conferir_confirmacao(self) -> None:
        """RN-07: rascunho com ao menos um item e total maior que zero."""
        self._exigir(StatusVenda.RASCUNHO)
        if not self.itens:
            raise VendaSemItensError
        if self.total <= 0:
            raise VendaComTotalZeroError

    def confirmar(self, numero: int, usuario_id: uuid.UUID, agora: datetime) -> None:
        self.conferir_confirmacao()
        self.status = StatusVenda.CONFIRMADA
        self.numero = numero
        self.confirmada_em = agora
        self.confirmada_por = usuario_id
        self.atualizado_em = agora

    def conferir_cancelamento(self) -> None:
        """RN-10: cancela-se somente venda ``CONFIRMADA``; ``CANCELADA`` é final."""
        self._exigir(StatusVenda.CONFIRMADA)

    def cancelar(self, motivo: str, usuario_id: uuid.UUID, agora: datetime) -> None:
        """RN-10: não apaga a venda, os itens nem o histórico."""
        self.conferir_cancelamento()
        self.status = StatusVenda.CANCELADA
        self.cancelada_em = agora
        self.cancelada_por = usuario_id
        self.motivo_cancelamento = motivo
        self.atualizado_em = agora

    def _exigir(self, status: StatusVenda) -> None:
        if self.status != status:
            raise StatusInvalidoError

    def __repr__(self) -> str:
        return f"Venda(id={self.id}, status={self.status}, numero={self.numero})"

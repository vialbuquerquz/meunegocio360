"""Interfaces que os casos de uso da venda esperam; ``infra`` e outros requisitos as implementam."""

import uuid
from collections.abc import Sequence
from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal
from typing import Protocol

from meunegocio360_core.shared.auditoria import RegistroAuditoria
from meunegocio360_core.shared.paginacao import Ordenacao, Paginacao
from meunegocio360_core.venda.domain.parcelas import Parcela
from meunegocio360_core.venda.domain.venda import StatusVenda, Venda


@dataclass(frozen=True)
class FiltroDeVendas:
    """Filtros combinados com E (contrato do ``GET /vendas``).

    ``numero`` e ``clientes_por_nome`` vêm do ``q`` (RN-14): a venda atende se tiver esse número
    OU se for de um desses clientes. ``status`` ``None`` equivale a ``TODAS``.
    """

    status: StatusVenda | None = None
    cliente_id: uuid.UUID | None = None
    de: date | None = None
    ate: date | None = None
    numero: int | None = None
    clientes_por_nome: Sequence[uuid.UUID] | None = None
    paginacao: Paginacao = field(default_factory=Paginacao)
    ordenacao: Ordenacao = field(default_factory=lambda: Ordenacao("dataVenda", decrescente=True))


class RepositorioDeVendas(Protocol):
    """Toda operação recebe o ``empresa_id`` (RN-01)."""

    def listar(self, empresa_id: uuid.UUID, filtro: FiltroDeVendas) -> tuple[Sequence[Venda], int]:
        """Vendas da página pedida (com os itens) e o total que atende ao filtro."""
        ...

    def buscar(self, empresa_id: uuid.UUID, venda_id: uuid.UUID) -> Venda | None: ...

    def buscar_para_atualizacao(self, empresa_id: uuid.UUID, venda_id: uuid.UUID) -> Venda | None:
        """Busca e bloqueia a linha (``FOR UPDATE``): confirmações e cancelamentos simultâneos
        da mesma venda são feitos um de cada vez (RN-14)."""
        ...

    def adicionar(self, venda: Venda) -> None: ...

    def remover(self, venda: Venda) -> None:
        """Exclui o rascunho; os itens saem junto (``ON DELETE CASCADE``)."""
        ...


class TrilhaDeAuditoria(Protocol):
    """``registro_auditoria`` na transação do caso de uso (RN-12)."""

    def registrar(self, registro: RegistroAuditoria) -> None: ...

    def historico(
        self, empresa_id: uuid.UUID, entidade: str, entidade_id: uuid.UUID
    ) -> Sequence[RegistroAuditoria]: ...


class Numeracao(Protocol):
    """``contador_numeracao``: incremento atômico por empresa e tipo (RN-09)."""

    def proximo(self, empresa_id: uuid.UUID, tipo: str) -> int: ...


# =========================================================================== contas a receber


@dataclass(frozen=True)
class PedidoDeContas:
    """O que a venda confirmada pede às contas a receber (RN-08)."""

    empresa_id: uuid.UUID
    venda_id: uuid.UUID
    numero_venda: int
    cliente_id: uuid.UUID
    usuario_id: uuid.UUID
    parcelas: Sequence[Parcela]


@dataclass(frozen=True)
class ContaDaVenda:
    """Resumo de uma conta a receber gerada pela venda (nunca dados de pagamento)."""

    id: uuid.UUID
    parcela: int
    total_parcelas: int
    valor: Decimal
    vencimento: date


class ContasReceberDaVenda(Protocol):
    """Ponto de extensão da RN-08 e da RN-10, implementado por RF-BE-008.

    A venda mantém uma lista de implementações registradas (como os verificadores de vínculo do
    RF-BE-003); nesta fase a lista está vazia: a confirmação não gera contas e ``contasReceber``
    volta vazio. Cada método recebe a ``transacao`` do caso de uso da venda (um objeto opaco
    para o domínio; na ``infra`` é a sessão do SQLAlchemy), para que a geração e o cancelamento
    das contas sejam gravados na MESMA transação da venda (RN-07, RN-10): se algo falhar,
    nada é gravado.
    """

    def gerar(self, transacao: object, pedido: PedidoDeContas) -> Sequence[ContaDaVenda]: ...

    def possui_conta_paga(
        self, transacao: object, empresa_id: uuid.UUID, venda_id: uuid.UUID
    ) -> bool: ...

    def cancelar_em_aberto(
        self,
        transacao: object,
        empresa_id: uuid.UUID,
        venda_id: uuid.UUID,
        usuario_id: uuid.UUID,
    ) -> None:
        """Cancela as contas ``ABERTA``/``VENCIDA`` da venda, com auditoria do usuário."""
        ...

    def resumir(
        self, transacao: object, empresa_id: uuid.UUID, venda_id: uuid.UUID
    ) -> Sequence[ContaDaVenda]: ...

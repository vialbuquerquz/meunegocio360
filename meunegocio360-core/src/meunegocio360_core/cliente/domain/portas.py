"""Interfaces que os casos de uso esperam; ``infra`` e outros requisitos as implementam."""

import uuid
from collections.abc import Sequence
from dataclasses import dataclass, field
from typing import Protocol

from meunegocio360_core.cliente.domain.cliente import Cliente
from meunegocio360_core.shared.paginacao import Ordenacao, Paginacao, Situacao


@dataclass(frozen=True)
class FiltroDeClientes:
    q: str | None = None
    situacao: Situacao = Situacao.ATIVO
    paginacao: Paginacao = field(default_factory=Paginacao)
    ordenacao: Ordenacao = field(default_factory=lambda: Ordenacao("nome"))


class RepositorioDeClientes(Protocol):
    """Toda operação recebe o ``empresa_id``: nenhuma consulta sai sem esse filtro (RN-01)."""

    def listar(
        self, empresa_id: uuid.UUID, filtro: FiltroDeClientes
    ) -> tuple[Sequence[Cliente], int]:
        """Clientes da página pedida e o total de clientes que atendem ao filtro."""
        ...

    def buscar(self, empresa_id: uuid.UUID, cliente_id: uuid.UUID) -> Cliente | None: ...

    def buscar_para_atualizacao(
        self, empresa_id: uuid.UUID, cliente_id: uuid.UUID
    ) -> Cliente | None:
        """Busca e bloqueia a linha (``FOR UPDATE``) durante a alteração."""
        ...

    def existe_documento(
        self, empresa_id: uuid.UUID, documento: str, *, exceto_id: uuid.UUID | None = None
    ) -> bool: ...

    def adicionar(self, cliente: Cliente) -> None: ...

    def remover(self, cliente: Cliente) -> None: ...

    def buscar_por_ids(self, empresa_id: uuid.UUID, ids: Sequence[uuid.UUID]) -> Sequence[Cliente]:
        """Clientes (ativos e inativos) da empresa com os ``ids`` pedidos, em qualquer ordem."""
        ...

    def ids_por_nome(self, empresa_id: uuid.UUID, q: str) -> Sequence[uuid.UUID]:
        """Ids dos clientes cujo nome contém ``q`` (sem distinguir maiúsculas e acentos)."""
        ...


class VerificadorVinculoCliente(Protocol):
    """Ponto de extensão da RN-06: diz se o cliente tem vínculos (vendas, OS...).

    Nesta fase não há implementações. Cada requisito que criar um vínculo registra a sua no
    módulo do cliente (``ModuloCliente.registrar_verificador_de_vinculo``), sem alterar esta
    feature. Vínculos de outro serviço (OS) são consultados pela API desse serviço (RNF-092);
    nunca por consulta direta às tabelas de outra feature (RNF-BE-05, RNF-090).
    """

    def possui_vinculo(self, empresa_id: uuid.UUID, cliente_id: uuid.UUID) -> bool: ...

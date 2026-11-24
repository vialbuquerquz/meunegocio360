"""Interfaces que os casos de uso esperam; ``infra`` e outros requisitos as implementam."""

import uuid
from collections.abc import Sequence
from dataclasses import dataclass, field
from typing import Protocol

from meunegocio360_core.fornecedor.domain.fornecedor import Fornecedor
from meunegocio360_core.shared.paginacao import Ordenacao, Paginacao, Situacao


@dataclass(frozen=True)
class FiltroDeFornecedores:
    q: str | None = None
    situacao: Situacao = Situacao.ATIVO
    paginacao: Paginacao = field(default_factory=Paginacao)
    ordenacao: Ordenacao = field(default_factory=lambda: Ordenacao("nome"))


class RepositorioDeFornecedores(Protocol):
    """Toda operação recebe o ``empresa_id``: nenhuma consulta sai sem esse filtro (RN-01)."""

    def listar(
        self, empresa_id: uuid.UUID, filtro: FiltroDeFornecedores
    ) -> tuple[Sequence[Fornecedor], int]:
        """Fornecedores da página pedida e o total de fornecedores que atendem ao filtro."""
        ...

    def buscar(self, empresa_id: uuid.UUID, fornecedor_id: uuid.UUID) -> Fornecedor | None: ...

    def buscar_para_atualizacao(
        self, empresa_id: uuid.UUID, fornecedor_id: uuid.UUID
    ) -> Fornecedor | None:
        """Busca e bloqueia a linha (``FOR UPDATE``) durante a alteração."""
        ...

    def existe_documento(
        self, empresa_id: uuid.UUID, documento: str, *, exceto_id: uuid.UUID | None = None
    ) -> bool: ...

    def adicionar(self, fornecedor: Fornecedor) -> None: ...

    def remover(self, fornecedor: Fornecedor) -> None: ...


class VerificadorVinculoFornecedor(Protocol):
    """Ponto de extensão da RN-04: diz se o fornecedor tem vínculos (pedidos de compra,
    contas a pagar...).

    Nesta fase não há implementações. Cada requisito que criar um vínculo registra a sua no
    módulo do fornecedor (``ModuloFornecedor.registrar_verificador_de_vinculo``), sem alterar
    esta feature. Vínculos de outro serviço (compras, no serviço Suprimentos) são consultados
    pela API desse serviço (RNF-092); nunca por consulta direta às tabelas de outra feature
    (RNF-BE-05, RNF-090).
    """

    def possui_vinculo(self, empresa_id: uuid.UUID, fornecedor_id: uuid.UUID) -> bool: ...

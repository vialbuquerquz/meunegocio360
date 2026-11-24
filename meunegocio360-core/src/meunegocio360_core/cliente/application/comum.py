"""Tipos compartilhados pelos casos de uso do cliente."""

import uuid
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from types import TracebackType
from typing import Protocol, Self

from meunegocio360_core.cliente.domain.cliente import Cliente
from meunegocio360_core.cliente.domain.portas import RepositorioDeClientes
from meunegocio360_core.shared.dominio import TipoPessoa


class UnidadeDeTrabalho(Protocol):
    """Fronteira transacional (RNF-BE-04): sem ``commit()``, tudo é desfeito ao sair do ``with``.

    O ``commit()`` traduz violações do banco para erros de negócio (RNF-BE-15).
    """

    clientes: RepositorioDeClientes

    def __enter__(self) -> Self: ...

    def __exit__(
        self,
        tipo: type[BaseException] | None,
        erro: BaseException | None,
        rastro: TracebackType | None,
    ) -> None: ...

    def commit(self) -> None: ...


FabricaDeUnidadeDeTrabalho = Callable[[], UnidadeDeTrabalho]


class ProvedorDeEmpresaAtiva(Protocol):
    """O que o cliente precisa da feature empresa: o ``EmpresaAtiva`` público (RNF-096).

    ``obter_id()`` lança o erro ``COMPANY_NOT_ACTIVE`` quando não há empresa ativa. Declarado
    aqui como protocolo para que esta feature não dependa dos detalhes de outra (RNF-BE-05).
    """

    def obter_id(self) -> uuid.UUID: ...


@dataclass(frozen=True)
class ClienteResumo:
    """O que a API devolve; a entidade nunca sai da camada de aplicação (RNF-BE-02)."""

    id: uuid.UUID
    tipo_pessoa: TipoPessoa
    nome: str
    documento: str
    email: str | None
    telefone: str | None
    ativo: bool
    criado_em: datetime
    atualizado_em: datetime
    versao: int

    @classmethod
    def de(cls, cliente: Cliente) -> "ClienteResumo":
        return cls(
            id=cliente.id,
            tipo_pessoa=cliente.tipo_pessoa,
            nome=cliente.nome,
            documento=cliente.documento,
            email=cliente.email,
            telefone=cliente.telefone,
            ativo=cliente.ativo,
            criado_em=cliente.criado_em,
            atualizado_em=cliente.atualizado_em,
            versao=cliente.versao,
        )

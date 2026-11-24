"""Entidade Cliente e as regras que dependem só do seu estado (RF-BE-003)."""

import uuid
from dataclasses import dataclass
from datetime import datetime
from enum import StrEnum

from meunegocio360_core.shared.dominio import VersaoDesatualizadaError


class TipoPessoa(StrEnum):
    """RN-02: ``FISICA`` usa CPF (11 dígitos) e ``JURIDICA`` usa CNPJ (14 dígitos)."""

    FISICA = "FISICA"
    JURIDICA = "JURIDICA"


@dataclass(frozen=True)
class DadosDoCliente:
    """Campos editáveis, já validados e normalizados pela camada ``api`` (RN-02, RN-04)."""

    tipo_pessoa: TipoPessoa
    nome: str
    documento: str
    email: str | None = None
    telefone: str | None = None


class Cliente:
    """Classe de domínio pura; o mapeamento para a tabela ``cliente`` fica em ``infra``."""

    # Atribuída pelo mapeamento (controle otimista, RNF-BE-22): 0 no cadastro.
    versao: int

    def __init__(
        self,
        *,
        id: uuid.UUID,
        empresa_id: uuid.UUID,
        dados: DadosDoCliente,
        criado_em: datetime,
    ) -> None:
        self.id = id
        self.empresa_id = empresa_id
        self._aplicar(dados)
        self.ativo = True
        self.criado_em = criado_em
        self.atualizado_em = criado_em

    @classmethod
    def cadastrar(cls, empresa_id: uuid.UUID, dados: DadosDoCliente, agora: datetime) -> "Cliente":
        """RN-01: o cliente pertence à empresa ativa, resolvida no servidor. Nasce ativo."""
        return cls(id=uuid.uuid4(), empresa_id=empresa_id, dados=dados, criado_em=agora)

    def conferir_versao(self, versao: int) -> None:
        """RN-09 e RNF-BE-28: a alteração só vale sobre a versão que o cliente leu."""
        if versao != self.versao:
            raise VersaoDesatualizadaError

    def atualizar(self, dados: DadosDoCliente, agora: datetime) -> None:
        """RN-09: tipo de pessoa e documento podem ser corrigidos."""
        self._aplicar(dados)
        self.atualizado_em = agora

    def alterar_situacao(self, ativo: bool, agora: datetime) -> None:
        """RN-07: inativo some das seleções, mas continua consultável e no histórico."""
        self.ativo = ativo
        self.atualizado_em = agora

    def _aplicar(self, dados: DadosDoCliente) -> None:
        self.tipo_pessoa = dados.tipo_pessoa
        self.nome = dados.nome
        self.documento = dados.documento
        self.email = dados.email
        self.telefone = dados.telefone

    def __repr__(self) -> str:  # sem dados pessoais (RNF-025)
        return f"Cliente(id={self.id}, ativo={self.ativo})"

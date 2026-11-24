"""DTOs de entrada e saída da API de fornecedores (RNF-BE-02, RNF-BE-11, RNF-020).

As validações espelham o contrato do RF-BE-004 e as regras herdadas do RF-BE-003 (RN-01),
usando os validadores de ``shared``. Mensagens em
português; o campo do erro usa o nome do contrato (camelCase).
"""

import uuid
from datetime import UTC, datetime

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    ValidationInfo,
    field_serializer,
    field_validator,
)
from pydantic.alias_generators import to_camel

from meunegocio360_core.fornecedor.application.comum import FornecedorResumo
from meunegocio360_core.fornecedor.domain.fornecedor import DadosDoFornecedor
from meunegocio360_core.shared.documentos import normalizar_documento
from meunegocio360_core.shared.dominio import TipoPessoa
from meunegocio360_core.shared.validacao import email_opcional, nome_de_pessoa, telefone_opcional


class _ModeloApi(BaseModel):
    """JSON em camelCase (RNF-BE-11)."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class FornecedorRequest(_ModeloApi):
    """Corpo do ``POST /fornecedores``."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "tipoPessoa": "FISICA",
                    "nome": "Maria da Silva",
                    "documento": "52998224725",
                    "email": "maria@exemplo.com.br",
                    "telefone": "11987654321",
                }
            ]
        }
    )

    # Declarado antes de ``documento``: o validador do documento depende do tipo (RN-01).
    tipo_pessoa: TipoPessoa = Field(description="`FISICA` (CPF) ou `JURIDICA` (CNPJ).")
    nome: str = Field(description="Obrigatório, de 2 a 150 caracteres.")
    documento: str = Field(
        description="CPF (11 dígitos) ou CNPJ (14 dígitos), conforme `tipoPessoa`. A máscara "
        "(`.`, `-`, `/`) é removida; o documento é armazenado só com dígitos."
    )
    email: str | None = Field(default=None, description="Opcional, até 160 caracteres.")
    telefone: str | None = Field(default=None, description="Opcional, 10 ou 11 dígitos.")

    @field_validator("nome")
    @classmethod
    def _validar_nome(cls, valor: str) -> str:
        return nome_de_pessoa(valor)

    @field_validator("documento")
    @classmethod
    def _validar_documento(cls, valor: str, info: ValidationInfo) -> str:
        # RN-01 e RNF-BE-27: só dígitos e verificadores do tipo. Sem tipo válido, o erro já
        # aparece em tipoPessoa e o documento não é conferido.
        return normalizar_documento(valor, info.data.get("tipo_pessoa"))

    @field_validator("email")
    @classmethod
    def _validar_email(cls, valor: str | None) -> str | None:
        return email_opcional(valor)

    @field_validator("telefone")
    @classmethod
    def _validar_telefone(cls, valor: str | None) -> str | None:
        return telefone_opcional(valor)

    def para_dados(self) -> DadosDoFornecedor:
        return DadosDoFornecedor(
            tipo_pessoa=self.tipo_pessoa,
            nome=self.nome,
            documento=self.documento,
            email=self.email,
            telefone=self.telefone,
        )


class FornecedorAtualizacaoRequest(FornecedorRequest):
    """Corpo do ``PUT /fornecedores/{id}``: todos os campos mais a ``versao`` lida (RN-01)."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "tipoPessoa": "FISICA",
                    "nome": "Maria da Silva",
                    "documento": "52998224725",
                    "email": "maria@exemplo.com.br",
                    "telefone": "11912345678",
                    "versao": 0,
                }
            ]
        }
    )

    versao: int = Field(ge=0, description="Versão lida no último GET (controle otimista).")


class SituacaoFornecedorRequest(_ModeloApi):
    """Corpo do ``PATCH /fornecedores/{id}/situacao``."""

    model_config = ConfigDict(json_schema_extra={"examples": [{"ativo": False, "versao": 2}]})

    ativo: bool
    versao: int = Field(ge=0)


class FornecedorResponse(_ModeloApi):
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

    @field_serializer("criado_em", "atualizado_em")
    def _em_utc(self, instante: datetime) -> str:
        """RNF-033: ISO 8601 em UTC (``2026-11-18T14:30:00Z``), seja qual for o fuso do banco."""
        return instante.astimezone(UTC).isoformat().replace("+00:00", "Z")

    @classmethod
    def de(cls, fornecedor: FornecedorResumo) -> "FornecedorResponse":
        return cls(
            id=fornecedor.id,
            tipo_pessoa=fornecedor.tipo_pessoa,
            nome=fornecedor.nome,
            documento=fornecedor.documento,
            email=fornecedor.email,
            telefone=fornecedor.telefone,
            ativo=fornecedor.ativo,
            criado_em=fornecedor.criado_em,
            atualizado_em=fornecedor.atualizado_em,
            versao=fornecedor.versao,
        )

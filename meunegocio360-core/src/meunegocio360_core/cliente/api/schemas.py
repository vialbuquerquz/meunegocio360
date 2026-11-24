"""DTOs de entrada e saída da API de clientes (RNF-BE-02, RNF-BE-11, RNF-020).

As validações espelham o contrato do RF-BE-003 e as regras RN-02, RN-04 e RN-09. Mensagens em
português; o campo do erro usa o nome do contrato (camelCase).
"""

import re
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

from meunegocio360_core.cliente.application.comum import ClienteResumo
from meunegocio360_core.cliente.domain.cliente import DadosDoCliente, TipoPessoa
from meunegocio360_core.shared.documentos import (
    cnpj_valido,
    cpf_valido,
    remover_mascara,
    somente_digitos,
)

_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _opcional(valor: str | None) -> str | None:
    """Texto opcional com *trim*; vazio equivale a não informado (RN-04)."""
    if valor is None:
        return None
    valor = valor.strip()
    return valor or None


class _ModeloApi(BaseModel):
    """JSON em camelCase (RNF-BE-11)."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class ClienteRequest(_ModeloApi):
    """Corpo do ``POST /clientes``."""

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

    # Declarado antes de ``documento``: o validador do documento depende do tipo (RN-02).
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
        valor = valor.strip()
        if not 2 <= len(valor) <= 150:
            raise ValueError("deve ter entre 2 e 150 caracteres")
        return valor

    @field_validator("documento")
    @classmethod
    def _validar_documento(cls, valor: str, info: ValidationInfo) -> str:
        # RN-02 e RNF-BE-27: armazenado só com dígitos e validado pelos verificadores.
        documento = remover_mascara(valor.strip())
        tipo = info.data.get("tipo_pessoa")
        if tipo is TipoPessoa.FISICA:
            if not somente_digitos(documento, 11):
                raise ValueError("pessoa física exige CPF com 11 dígitos")
            if not cpf_valido(documento):
                raise ValueError("deve ser um CPF válido")
        elif tipo is TipoPessoa.JURIDICA:
            if not somente_digitos(documento, 14):
                raise ValueError("pessoa jurídica exige CNPJ com 14 dígitos")
            if not cnpj_valido(documento):
                raise ValueError("deve ser um CNPJ válido")
        # Sem tipo válido, o erro já aparece em tipoPessoa; o documento não é conferido.
        return documento

    @field_validator("email")
    @classmethod
    def _validar_email(cls, valor: str | None) -> str | None:
        valor = _opcional(valor)
        if valor is not None and (len(valor) > 160 or not _EMAIL.match(valor)):
            raise ValueError("deve ser um e-mail válido com até 160 caracteres")
        return valor

    @field_validator("telefone")
    @classmethod
    def _validar_telefone(cls, valor: str | None) -> str | None:
        valor = _opcional(valor)
        if valor is not None and not (somente_digitos(valor, 10) or somente_digitos(valor, 11)):
            raise ValueError("deve ter 10 ou 11 dígitos, sem pontuação")
        return valor

    def para_dados(self) -> DadosDoCliente:
        return DadosDoCliente(
            tipo_pessoa=self.tipo_pessoa,
            nome=self.nome,
            documento=self.documento,
            email=self.email,
            telefone=self.telefone,
        )


class ClienteAtualizacaoRequest(ClienteRequest):
    """Corpo do ``PUT /clientes/{id}``: todos os campos mais a ``versao`` lida (RN-09)."""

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


class SituacaoClienteRequest(_ModeloApi):
    """Corpo do ``PATCH /clientes/{id}/situacao``."""

    model_config = ConfigDict(json_schema_extra={"examples": [{"ativo": False, "versao": 2}]})

    ativo: bool
    versao: int = Field(ge=0)


class ClienteResponse(_ModeloApi):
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
    def de(cls, cliente: ClienteResumo) -> "ClienteResponse":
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

"""Validações de campos de contato reutilizadas pelos DTOs (RF-BE-003 RN-04, RF-BE-004 RN-01).

Funções puras: devolvem o valor normalizado (com *trim*) ou lançam ``ValueError`` com a
mensagem em português, que o tratador de erros põe no campo correspondente (RNF-BE-14).
"""

import re

from meunegocio360_core.shared.documentos import somente_digitos

_EMAIL = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def texto_opcional(valor: str | None) -> str | None:
    """Texto opcional com *trim*; vazio equivale a não informado."""
    if valor is None:
        return None
    valor = valor.strip()
    return valor or None


def nome_de_pessoa(valor: str) -> str:
    """Nome obrigatório, de 2 a 150 caracteres."""
    valor = valor.strip()
    if not 2 <= len(valor) <= 150:
        raise ValueError("deve ter entre 2 e 150 caracteres")
    return valor


def email_opcional(valor: str | None) -> str | None:
    valor = texto_opcional(valor)
    if valor is not None and (len(valor) > 160 or not _EMAIL.match(valor)):
        raise ValueError("deve ser um e-mail válido com até 160 caracteres")
    return valor


def telefone_opcional(valor: str | None) -> str | None:
    valor = texto_opcional(valor)
    if valor is not None and not (somente_digitos(valor, 10) or somente_digitos(valor, 11)):
        raise ValueError("deve ter 10 ou 11 dígitos, sem pontuação")
    return valor

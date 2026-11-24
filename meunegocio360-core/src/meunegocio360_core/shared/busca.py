"""Busca textual das listagens (RNF-BE-16, RNF-BE-26), reutilizada pelos cadastros.

O texto vai sempre como parâmetro da consulta, nunca concatenado no SQL (sem injeção).
"""

import re

from sqlalchemy import ColumnElement, or_

from meunegocio360_core.shared.paginacao import Situacao


def padrao_contem(texto: str) -> str:
    """Padrão ``LIKE`` "contém", com ``%``, ``_`` e ``\\`` escapados (curingas literais)."""
    return "%" + re.sub(r"([\\%_])", r"\\\1", texto) + "%"


def contem(
    coluna: ColumnElement[str], q: str, *, collation: str | None = None
) -> ColumnElement[bool]:
    """Coluna contém ``q``. Com ``collation`` (ex.: ``ci_ai``), a comparação usa essa collation
    só nesta consulta, sem mudar a coluna nem as suas restrições."""
    alvo = coluna.collate(collation) if collation else coluna
    return alvo.like(padrao_contem(q))


def nome_ou_documento(
    nome: ColumnElement[str], documento: ColumnElement[str], q: str
) -> ColumnElement[bool]:
    """Nome contém ``q`` (a collation ``ci_ai`` da coluna ignora maiúsculas e acentos) OU
    documento contém os dígitos de ``q`` (a máscara é ignorada)."""
    criterios = [nome.like(padrao_contem(q))]
    digitos = re.sub(r"\D", "", q)
    if digitos:
        criterios.append(documento.like(padrao_contem(digitos)))
    return or_(*criterios)


def por_situacao(ativo: ColumnElement[bool], situacao: Situacao) -> ColumnElement[bool] | None:
    """Critério do filtro ``situacao``; ``None`` para ``TODOS`` (sem filtro)."""
    if situacao is Situacao.TODOS:
        return None
    return ativo.is_(situacao is Situacao.ATIVO)

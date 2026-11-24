"""Valores monetários (RNF-033): decimal em *string*, nunca ``float``.

Na entrada, só texto no formato ``123`` ou ``123.45`` (ponto como separador, até 2 casas);
números JSON, vírgula e outros formatos são recusados para não haver arredondamento implícito.
Na saída, sempre 2 casas (``"89.90"``).
"""

import re
from decimal import Decimal

_FORMATO = re.compile(r"^-?\d+(\.\d{1,2})?$")
DUAS_CASAS = Decimal("0.01")


def decimal_monetario(valor: object) -> Decimal:
    """Converte o texto recebido em ``Decimal`` exato; lança ``ValueError`` se inválido."""
    if not isinstance(valor, str):
        raise ValueError('deve ser um texto decimal com ponto, por exemplo "89.90"')
    texto = valor.strip()
    if not _FORMATO.match(texto):
        raise ValueError('deve ser um decimal com ponto e até 2 casas, por exemplo "89.90"')
    return Decimal(texto)


def formatar_monetario(valor: Decimal) -> str:
    """``Decimal`` como texto com exatamente 2 casas."""
    return str(valor.quantize(DUAS_CASAS))

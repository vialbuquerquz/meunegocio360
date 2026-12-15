"""Divisão do total da venda em parcelas (RF-BE-007, RN-08).

Cada parcela vale ``total ÷ parcelas`` truncado em centavos e a última absorve a diferença, de
modo que a soma é exatamente o total (``100.00`` em 3 → ``33.33``, ``33.33``, ``33.34``). A
primeira vence em ``primeiro_vencimento`` e cada uma das seguintes no mesmo dia do mês
seguinte, ou no último dia do mês quando esse dia não existe (31/01 → 28/02 ou 29/02 → 31/03).
"""

import calendar
from dataclasses import dataclass
from datetime import date
from decimal import ROUND_DOWN, Decimal

from meunegocio360_core.shared.valores import DUAS_CASAS

PARCELAS_MAXIMAS = 12


@dataclass(frozen=True)
class Parcela:
    numero: int
    total_parcelas: int
    valor: Decimal
    vencimento: date


def _somar_meses(base: date, meses: int) -> date:
    """Mesmo dia ``meses`` à frente; último dia do mês quando o dia não existe."""
    indice = base.month - 1 + meses
    ano, mes = base.year + indice // 12, indice % 12 + 1
    return date(ano, mes, min(base.day, calendar.monthrange(ano, mes)[1]))


def dividir_em_parcelas(total: Decimal, parcelas: int, primeiro_vencimento: date) -> list[Parcela]:
    if not 1 <= parcelas <= PARCELAS_MAXIMAS:
        raise ValueError("parcelas fora de 1 a 12")
    valor = (total / parcelas).quantize(DUAS_CASAS, rounding=ROUND_DOWN)
    ultima = total - valor * (parcelas - 1)
    return [
        Parcela(
            numero=n,
            total_parcelas=parcelas,
            valor=ultima if n == parcelas else valor,
            # Sempre a partir do primeiro vencimento: 31/01, 28/02, 31/03 (e não 28/03).
            vencimento=_somar_meses(primeiro_vencimento, n - 1),
        )
        for n in range(1, parcelas + 1)
    ]

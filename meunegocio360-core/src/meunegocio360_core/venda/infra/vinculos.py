"""Implementações dos pontos de extensão de vínculo (RN-13): cliente ou item usados em
qualquer venda (rascunho, confirmada ou cancelada) não podem ser excluídos, só inativados.

São registradas nos módulos de cliente e de catálogo pela aplicação (``main.py``), sem alterar o
código dessas features. Cada uma consulta só as tabelas da própria venda (RNF-BE-05).
"""

import uuid

from sqlalchemy import exists, select

from meunegocio360_core.shared.banco import FabricaDeSessoes
from meunegocio360_core.venda.infra.orm import tabela_item_venda, tabela_venda


class VendaDoCliente:
    """``VerificadorVinculoCliente`` do RF-BE-003 (RN-06)."""

    def __init__(self, fabrica_de_sessoes: FabricaDeSessoes) -> None:
        self._fabrica = fabrica_de_sessoes

    def possui_vinculo(self, empresa_id: uuid.UUID, cliente_id: uuid.UUID) -> bool:
        t = tabela_venda
        criterio = (t.c.empresa_id == empresa_id) & (t.c.cliente_id == cliente_id)
        with self._fabrica() as sessao:
            return bool(sessao.scalar(select(exists().where(criterio))))


class VendaDoItem:
    """``VerificadorVinculoItem`` do RF-BE-005 (RN-09)."""

    def __init__(self, fabrica_de_sessoes: FabricaDeSessoes) -> None:
        self._fabrica = fabrica_de_sessoes

    def possui_vinculo(self, empresa_id: uuid.UUID, item_id: uuid.UUID) -> bool:
        t = tabela_item_venda
        criterio = (t.c.empresa_id == empresa_id) & (t.c.item_catalogo_id == item_id)
        with self._fabrica() as sessao:
            return bool(sessao.scalar(select(exists().where(criterio))))

"""Consulta pública do catálogo para as demais features (RNF-BE-05).

Vendas (e, no futuro, compras) não acessam o repositório nem a entidade do item: usam esta
interface de caso de uso, exposta por ``ModuloCatalogo.consulta``. Ela só lê, recebe o
``empresa_id`` já resolvido por quem chama e devolve ``ItemResumo`` (nunca a entidade).
"""

import uuid
from collections.abc import Sequence

from meunegocio360_core.catalogo.application.comum import FabricaDeUnidadeDeTrabalho, ItemResumo


class ConsultaDeItens:
    def __init__(self, nova_unidade_de_trabalho: FabricaDeUnidadeDeTrabalho) -> None:
        self._nova_uow = nova_unidade_de_trabalho

    def por_ids(self, empresa_id: uuid.UUID, ids: Sequence[uuid.UUID]) -> list[ItemResumo]:
        """Itens (ativos e inativos) da empresa; ids de outra empresa não voltam."""
        with self._nova_uow() as uow:
            return [ItemResumo.de(i) for i in uow.itens.buscar_por_ids(empresa_id, ids)]

"""Consulta pública de clientes para as demais features (RNF-BE-05).

Outras features (vendas, contas a receber) não acessam o repositório nem a entidade do cliente:
usam esta interface de caso de uso, exposta por ``ModuloCliente.consulta``. Ela só lê, recebe o
``empresa_id`` já resolvido por quem chama e devolve ``ClienteResumo`` (nunca a entidade).
"""

import uuid
from collections.abc import Sequence

from meunegocio360_core.cliente.application.comum import ClienteResumo, FabricaDeUnidadeDeTrabalho


class ConsultaDeClientes:
    def __init__(self, nova_unidade_de_trabalho: FabricaDeUnidadeDeTrabalho) -> None:
        self._nova_uow = nova_unidade_de_trabalho

    def por_ids(self, empresa_id: uuid.UUID, ids: Sequence[uuid.UUID]) -> list[ClienteResumo]:
        """Clientes (ativos e inativos) da empresa; ids de outra empresa não voltam."""
        with self._nova_uow() as uow:
            return [ClienteResumo.de(c) for c in uow.clientes.buscar_por_ids(empresa_id, ids)]

    def ids_por_nome(self, empresa_id: uuid.UUID, q: str) -> list[uuid.UUID]:
        """Ids dos clientes cujo nome contém ``q``, sem distinguir maiúsculas e acentos."""
        with self._nova_uow() as uow:
            return list(uow.clientes.ids_por_nome(empresa_id, q))

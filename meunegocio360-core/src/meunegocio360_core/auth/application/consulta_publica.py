"""Consulta pública de usuários para as demais features (RNF-BE-05).

As trilhas de auditoria e os registros de "quem fez" (ex.: ``confirmadaPor`` da venda) guardam
só o ``usuario_id``; o nome exibido vem daqui, exposto por ``ModuloAuth.consulta_de_usuarios``.
Devolve apenas o nome: nunca e-mail, perfil ou dados de credencial.
"""

import uuid
from collections.abc import Sequence

from meunegocio360_core.auth.application.comum import FabricaDeUnidadeDeTrabalho


class ConsultaDeUsuarios:
    def __init__(self, nova_unidade_de_trabalho: FabricaDeUnidadeDeTrabalho) -> None:
        self._nova_uow = nova_unidade_de_trabalho

    def nomes(self, ids: Sequence[uuid.UUID]) -> dict[uuid.UUID, str]:
        with self._nova_uow() as uow:
            return uow.usuarios.nomes_por_ids(ids)

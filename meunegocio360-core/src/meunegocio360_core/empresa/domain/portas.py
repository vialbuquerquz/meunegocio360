"""Interfaces que os casos de uso esperam; ``infra`` as implementa (RNF-010)."""

import uuid
from dataclasses import dataclass
from typing import Protocol

from meunegocio360_core.empresa.domain.empresa import Empresa
from meunegocio360_core.shared.paginacao import Ordenacao


@dataclass(frozen=True)
class ConsultaDeInativas:
    """Página pedida (``page`` a partir de 0, RNF-BE-13) e ordenação."""

    pagina: int
    tamanho: int
    ordenacao: Ordenacao


class RepositorioDeEmpresas(Protocol):
    def buscar_ativa(self) -> Empresa | None: ...

    def listar_inativas(self, consulta: ConsultaDeInativas) -> tuple[list[Empresa], int]:
        """Uma página das empresas inativas e o total de inativas."""
        ...

    def buscar_por_id_para_atualizacao(self, empresa_id: uuid.UUID) -> Empresa | None:
        """Busca e bloqueia a linha (``FOR UPDATE``) durante a alteração."""
        ...

    def existe_cnpj(self, cnpj: str, *, exceto_id: uuid.UUID | None = None) -> bool: ...

    def existe_outra_ativa(self, exceto_id: uuid.UUID) -> bool: ...

    def adicionar(self, empresa: Empresa) -> None: ...

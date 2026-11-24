"""Casos de uso do cliente (RF-BE-003, "Contrato da API" e "Regras de negócio").

Todos resolvem o ``empresa_id`` no servidor pelo ``EmpresaAtiva`` (RN-01, RNF-096) e só
enxergam clientes dessa empresa. A autorização por perfil é aplicada nas rotas. A unicidade do
documento (RN-03) é checada antes para devolver o erro certo, e o banco a garante de novo
(``uk_cliente_empresa_documento``) contra condições de corrida.
"""

import uuid
from collections.abc import Sequence

from meunegocio360_core.cliente.application.comum import (
    ClienteResumo,
    FabricaDeUnidadeDeTrabalho,
    ProvedorDeEmpresaAtiva,
)
from meunegocio360_core.cliente.domain.cliente import Cliente, DadosDoCliente
from meunegocio360_core.cliente.domain.erros import (
    ClienteComHistoricoError,
    ClienteNaoEncontradoError,
    DocumentoDuplicadoError,
)
from meunegocio360_core.cliente.domain.portas import (
    FiltroDeClientes,
    RepositorioDeClientes,
    VerificadorVinculoCliente,
)
from meunegocio360_core.shared.paginacao import Pagina
from meunegocio360_core.shared.relogio import Relogio


def _buscar_para_alterar(
    repositorio: RepositorioDeClientes, empresa_id: uuid.UUID, cliente_id: uuid.UUID
) -> Cliente:
    cliente = repositorio.buscar_para_atualizacao(empresa_id, cliente_id)
    if cliente is None:
        raise ClienteNaoEncontradoError
    return cliente


class _CasoDeUso:
    def __init__(
        self,
        nova_unidade_de_trabalho: FabricaDeUnidadeDeTrabalho,
        empresa_ativa: ProvedorDeEmpresaAtiva,
    ) -> None:
        self._nova_uow = nova_unidade_de_trabalho
        self._empresa_ativa = empresa_ativa


class ListarClientes(_CasoDeUso):
    """``GET /clientes``: busca por nome ou documento, filtro por situação e paginação."""

    def executar(self, filtro: FiltroDeClientes) -> Pagina[ClienteResumo]:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            clientes, total = uow.clientes.listar(empresa_id, filtro)
            return Pagina(
                [ClienteResumo.de(c) for c in clientes],
                filtro.paginacao.pagina,
                filtro.paginacao.tamanho,
                total,
            )


class ObterCliente(_CasoDeUso):
    """``GET /clientes/{id}``: inclusive inativos (RN-07)."""

    def executar(self, cliente_id: uuid.UUID) -> ClienteResumo:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            cliente = uow.clientes.buscar(empresa_id, cliente_id)
            if cliente is None:
                raise ClienteNaoEncontradoError
            return ClienteResumo.de(cliente)


class _CasoDeUsoComRelogio(_CasoDeUso):
    def __init__(
        self,
        nova_unidade_de_trabalho: FabricaDeUnidadeDeTrabalho,
        empresa_ativa: ProvedorDeEmpresaAtiva,
        relogio: Relogio,
    ) -> None:
        super().__init__(nova_unidade_de_trabalho, empresa_ativa)
        self._relogio = relogio


class CadastrarCliente(_CasoDeUsoComRelogio):
    """``POST /clientes``: cria o cliente ativo na empresa ativa (RN-01, RN-03)."""

    def executar(self, dados: DadosDoCliente) -> ClienteResumo:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            if uow.clientes.existe_documento(empresa_id, dados.documento):
                raise DocumentoDuplicadoError
            cliente = Cliente.cadastrar(empresa_id, dados, self._relogio.agora())
            uow.clientes.adicionar(cliente)
            uow.commit()
            return ClienteResumo.de(cliente)


class AtualizarCliente(_CasoDeUsoComRelogio):
    """``PUT /clientes/{id}``: exige a versão lida; tipo e documento podem mudar (RN-09)."""

    def executar(self, cliente_id: uuid.UUID, dados: DadosDoCliente, versao: int) -> ClienteResumo:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            cliente = _buscar_para_alterar(uow.clientes, empresa_id, cliente_id)
            cliente.conferir_versao(versao)
            if dados.documento != cliente.documento and uow.clientes.existe_documento(
                empresa_id, dados.documento, exceto_id=cliente.id
            ):
                raise DocumentoDuplicadoError
            cliente.atualizar(dados, self._relogio.agora())
            uow.commit()
            return ClienteResumo.de(cliente)


class AlterarSituacaoCliente(_CasoDeUsoComRelogio):
    """``PATCH /clientes/{id}/situacao``: inativa ou reativa (RN-07)."""

    def executar(self, cliente_id: uuid.UUID, ativo: bool, versao: int) -> ClienteResumo:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            cliente = _buscar_para_alterar(uow.clientes, empresa_id, cliente_id)
            # RN-07: idempotente. Repetir o pedido (mesmo com a versão de antes da primeira
            # alteração) devolve o estado atual, sem conflito e sem nova versão.
            if cliente.ativo == ativo:
                return ClienteResumo.de(cliente)
            cliente.conferir_versao(versao)
            cliente.alterar_situacao(ativo, self._relogio.agora())
            uow.commit()
            return ClienteResumo.de(cliente)


class ExcluirCliente(_CasoDeUso):
    """``DELETE /clientes/{id}``: só sem vínculos (RN-05); consulta o ponto de extensão (RN-06)."""

    def __init__(
        self,
        nova_unidade_de_trabalho: FabricaDeUnidadeDeTrabalho,
        empresa_ativa: ProvedorDeEmpresaAtiva,
        verificadores: Sequence[VerificadorVinculoCliente],
    ) -> None:
        super().__init__(nova_unidade_de_trabalho, empresa_ativa)
        self._verificadores = verificadores

    def executar(self, cliente_id: uuid.UUID) -> None:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            # A linha fica bloqueada até o fim: ninguém altera o cliente durante a verificação.
            cliente = _buscar_para_alterar(uow.clientes, empresa_id, cliente_id)
            if any(v.possui_vinculo(empresa_id, cliente.id) for v in self._verificadores):
                raise ClienteComHistoricoError
            uow.clientes.remover(cliente)
            uow.commit()

"""Casos de uso do fornecedor (RF-BE-004, "Contrato da API" e "Regras de negócio").

Todos resolvem o ``empresa_id`` no servidor pelo ``EmpresaAtiva`` (RN-01, RNF-096) e só
enxergam fornecedores dessa empresa. A autorização por perfil é aplicada nas rotas. A unicidade do
documento (RN-02, só entre fornecedores: cliente com o mesmo documento não conta) é
checada antes para devolver o erro certo, e o banco a garante de novo
(``uk_fornecedor_empresa_documento``) contra condições de corrida.
"""

import uuid
from collections.abc import Sequence

from meunegocio360_core.fornecedor.application.comum import (
    FabricaDeUnidadeDeTrabalho,
    FornecedorResumo,
    ProvedorDeEmpresaAtiva,
)
from meunegocio360_core.fornecedor.domain.erros import (
    DocumentoDuplicadoError,
    FornecedorComHistoricoError,
    FornecedorNaoEncontradoError,
)
from meunegocio360_core.fornecedor.domain.fornecedor import DadosDoFornecedor, Fornecedor
from meunegocio360_core.fornecedor.domain.portas import (
    FiltroDeFornecedores,
    RepositorioDeFornecedores,
    VerificadorVinculoFornecedor,
)
from meunegocio360_core.shared.paginacao import Pagina
from meunegocio360_core.shared.relogio import Relogio


def _buscar_para_alterar(
    repositorio: RepositorioDeFornecedores, empresa_id: uuid.UUID, fornecedor_id: uuid.UUID
) -> Fornecedor:
    fornecedor = repositorio.buscar_para_atualizacao(empresa_id, fornecedor_id)
    if fornecedor is None:
        raise FornecedorNaoEncontradoError
    return fornecedor


class _CasoDeUso:
    def __init__(
        self,
        nova_unidade_de_trabalho: FabricaDeUnidadeDeTrabalho,
        empresa_ativa: ProvedorDeEmpresaAtiva,
    ) -> None:
        self._nova_uow = nova_unidade_de_trabalho
        self._empresa_ativa = empresa_ativa


class ListarFornecedores(_CasoDeUso):
    """``GET /fornecedores``: busca por nome ou documento, filtro por situação e paginação."""

    def executar(self, filtro: FiltroDeFornecedores) -> Pagina[FornecedorResumo]:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            fornecedores, total = uow.fornecedores.listar(empresa_id, filtro)
            return Pagina(
                [FornecedorResumo.de(c) for c in fornecedores],
                filtro.paginacao.pagina,
                filtro.paginacao.tamanho,
                total,
            )


class ObterFornecedor(_CasoDeUso):
    """``GET /fornecedores/{id}``: inclusive inativos (RN-01)."""

    def executar(self, fornecedor_id: uuid.UUID) -> FornecedorResumo:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            fornecedor = uow.fornecedores.buscar(empresa_id, fornecedor_id)
            if fornecedor is None:
                raise FornecedorNaoEncontradoError
            return FornecedorResumo.de(fornecedor)


class _CasoDeUsoComRelogio(_CasoDeUso):
    def __init__(
        self,
        nova_unidade_de_trabalho: FabricaDeUnidadeDeTrabalho,
        empresa_ativa: ProvedorDeEmpresaAtiva,
        relogio: Relogio,
    ) -> None:
        super().__init__(nova_unidade_de_trabalho, empresa_ativa)
        self._relogio = relogio


class CadastrarFornecedor(_CasoDeUsoComRelogio):
    """``POST /fornecedores``: cria o fornecedor ativo na empresa ativa (RN-01, RN-02)."""

    def executar(self, dados: DadosDoFornecedor) -> FornecedorResumo:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            if uow.fornecedores.existe_documento(empresa_id, dados.documento):
                raise DocumentoDuplicadoError
            fornecedor = Fornecedor.cadastrar(empresa_id, dados, self._relogio.agora())
            uow.fornecedores.adicionar(fornecedor)
            uow.commit()
            return FornecedorResumo.de(fornecedor)


class AtualizarFornecedor(_CasoDeUsoComRelogio):
    """``PUT /fornecedores/{id}``: exige a versão lida; tipo e documento podem mudar (RN-01)."""

    def executar(
        self, fornecedor_id: uuid.UUID, dados: DadosDoFornecedor, versao: int
    ) -> FornecedorResumo:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            fornecedor = _buscar_para_alterar(uow.fornecedores, empresa_id, fornecedor_id)
            fornecedor.conferir_versao(versao)
            if dados.documento != fornecedor.documento and uow.fornecedores.existe_documento(
                empresa_id, dados.documento, exceto_id=fornecedor.id
            ):
                raise DocumentoDuplicadoError
            fornecedor.atualizar(dados, self._relogio.agora())
            uow.commit()
            return FornecedorResumo.de(fornecedor)


class AlterarSituacaoFornecedor(_CasoDeUsoComRelogio):
    """``PATCH /fornecedores/{id}/situacao``: inativa ou reativa (RN-01)."""

    def executar(self, fornecedor_id: uuid.UUID, ativo: bool, versao: int) -> FornecedorResumo:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            fornecedor = _buscar_para_alterar(uow.fornecedores, empresa_id, fornecedor_id)
            # RN-01: idempotente. Repetir o pedido (mesmo com a versão de antes da primeira
            # alteração) devolve o estado atual, sem conflito e sem nova versão.
            if fornecedor.ativo == ativo:
                return FornecedorResumo.de(fornecedor)
            fornecedor.conferir_versao(versao)
            fornecedor.alterar_situacao(ativo, self._relogio.agora())
            uow.commit()
            return FornecedorResumo.de(fornecedor)


class ExcluirFornecedor(_CasoDeUso):
    """``DELETE /fornecedores/{id}``: só sem vínculos (RN-03), conforme o ponto de extensão
    (RN-04)."""

    def __init__(
        self,
        nova_unidade_de_trabalho: FabricaDeUnidadeDeTrabalho,
        empresa_ativa: ProvedorDeEmpresaAtiva,
        verificadores: Sequence[VerificadorVinculoFornecedor],
    ) -> None:
        super().__init__(nova_unidade_de_trabalho, empresa_ativa)
        self._verificadores = verificadores

    def executar(self, fornecedor_id: uuid.UUID) -> None:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            # A linha fica bloqueada até o fim: ninguém altera o fornecedor durante a verificação.
            fornecedor = _buscar_para_alterar(uow.fornecedores, empresa_id, fornecedor_id)
            if any(v.possui_vinculo(empresa_id, fornecedor.id) for v in self._verificadores):
                raise FornecedorComHistoricoError
            uow.fornecedores.remover(fornecedor)
            uow.commit()

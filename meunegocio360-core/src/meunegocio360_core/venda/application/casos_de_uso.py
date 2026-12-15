"""Casos de uso da venda (RF-BE-007, "Contrato da API" e "Regras de negócio").

Todos resolvem o ``empresa_id`` no servidor pelo ``EmpresaAtiva`` (RN-01, RNF-096) e só
enxergam vendas dessa empresa. A autorização por perfil é aplicada nas rotas. Cada caso de uso
que grava faz tudo numa única transação (RNF-BE-04): venda, número, auditoria e contas a
receber são gravados juntos, ou nada é gravado (RN-07, RN-10).
"""

import uuid
from collections.abc import Sequence
from datetime import date
from zoneinfo import ZoneInfo

from meunegocio360_core.shared.auditoria import RegistroAuditoria
from meunegocio360_core.shared.paginacao import Pagina
from meunegocio360_core.shared.relogio import Relogio
from meunegocio360_core.venda.application.comum import (
    ClienteConsultado,
    ClienteDaVenda,
    ConsultaDeClientes,
    ConsultaDeItens,
    ConsultaDeUsuarios,
    DadosDaVenda,
    EventoDoHistorico,
    FabricaDeUnidadeDeTrabalho,
    ItemDaVendaResumo,
    LinhaPedida,
    ProvedorDeEmpresaAtiva,
    UnidadeDeTrabalho,
    UsuarioDaVenda,
    VendaDetalhe,
    VendaResumo,
)
from meunegocio360_core.venda.domain.erros import (
    ClienteInvalidoError,
    ItemInvalidoError,
    PeriodoInvalidoError,
    PrimeiroVencimentoInvalidoError,
    VendaComContaPagaError,
    VendaNaoEncontradaError,
)
from meunegocio360_core.venda.domain.parcelas import dividir_em_parcelas
from meunegocio360_core.venda.domain.portas import (
    ContaDaVenda,
    ContasReceberDaVenda,
    FiltroDeVendas,
    PedidoDeContas,
)
from meunegocio360_core.venda.domain.venda import ItemDoCatalogo, LinhaDaVenda, Venda

ENTIDADE = "VENDA"
TIPO_NUMERACAO = "VENDA"
ACAO_CONFIRMADA = "VENDA_CONFIRMADA"
ACAO_CANCELADA = "VENDA_CANCELADA"


class _CasoDeUso:
    def __init__(
        self,
        nova_unidade_de_trabalho: FabricaDeUnidadeDeTrabalho,
        empresa_ativa: ProvedorDeEmpresaAtiva,
        relogio: Relogio,
        clientes: ConsultaDeClientes,
        itens: ConsultaDeItens,
        usuarios: ConsultaDeUsuarios,
        contas_receber: Sequence[ContasReceberDaVenda],
    ) -> None:
        self._nova_uow = nova_unidade_de_trabalho
        self._empresa_ativa = empresa_ativa
        self._relogio = relogio
        self._clientes = clientes
        self._itens = itens
        self._usuarios = usuarios
        self._contas_receber = contas_receber

    # ------------------------------------------------------------------ apoio

    def _hoje(self) -> date:
        """Hoje no fuso horário da empresa (RF-BE-002, RN-05), e não no do servidor."""
        fuso = ZoneInfo(self._empresa_ativa.obter_fuso_horario())
        return self._relogio.agora().astimezone(fuso).date()

    def _cliente_ativo(self, empresa_id: uuid.UUID, cliente_id: uuid.UUID) -> ClienteConsultado:
        """RN-02: cliente da empresa ativa e ativo."""
        encontrados = self._clientes.por_ids(empresa_id, [cliente_id])
        if not encontrados or not encontrados[0].ativo:
            raise ClienteInvalidoError
        return encontrados[0]

    def _linhas(self, empresa_id: uuid.UUID, pedidas: Sequence[LinhaPedida]) -> list[LinhaDaVenda]:
        """RN-02, RN-03 e RN-05: cada item deve ser ativo da empresa; a linha guarda o
        *snapshot* do item e usa o preço do catálogo quando o preço não é informado."""
        ids = list({linha.item_catalogo_id for linha in pedidas})
        ativos = {i.id: i for i in self._itens.por_ids(empresa_id, ids) if i.ativo}
        invalidas = [n for n, linha in enumerate(pedidas) if linha.item_catalogo_id not in ativos]
        if invalidas:
            raise ItemInvalidoError(invalidas)
        linhas = []
        for pedida in pedidas:
            item = ativos[pedida.item_catalogo_id]
            snapshot = ItemDoCatalogo(
                id=item.id,
                codigo=item.codigo,
                nome=item.nome,
                tipo=str(item.tipo),
                unidade=item.unidade,
                preco=item.preco,
            )
            preco = pedida.preco_unitario if pedida.preco_unitario is not None else item.preco
            linhas.append(LinhaDaVenda(snapshot, pedida.quantidade, preco))
        return linhas

    def _revalidar_vinculos(self, empresa_id: uuid.UUID, venda: Venda) -> None:
        """RN-02: na confirmação, cliente e itens ainda precisam estar ativos."""
        self._cliente_ativo(empresa_id, venda.cliente_id)
        ids = list({item.item_catalogo_id for item in venda.itens})
        ativos = {i.id for i in self._itens.por_ids(empresa_id, ids) if i.ativo}
        invalidas = [n for n, item in enumerate(venda.itens) if item.item_catalogo_id not in ativos]
        if invalidas:
            raise ItemInvalidoError(invalidas)

    def _detalhar(
        self,
        uow: UnidadeDeTrabalho,
        empresa_id: uuid.UUID,
        venda: Venda,
        contas: Sequence[ContaDaVenda] | None = None,
    ) -> VendaDetalhe:
        """Monta a resposta: cliente atual, itens, histórico (RN-12) e contas geradas."""
        historico = uow.auditoria.historico(empresa_id, ENTIDADE, venda.id)
        if contas is None:
            contas = [
                conta
                for implementacao in self._contas_receber
                for conta in implementacao.resumir(uow.transacao, empresa_id, venda.id)
            ]
        ids_usuarios = {r.usuario_id for r in historico}
        ids_usuarios |= {u for u in (venda.confirmada_por, venda.cancelada_por) if u is not None}
        nomes = self._usuarios.nomes(list(ids_usuarios)) if ids_usuarios else {}

        def usuario(usuario_id: uuid.UUID | None) -> UsuarioDaVenda | None:
            if usuario_id is None:
                return None
            return UsuarioDaVenda(usuario_id, nomes.get(usuario_id, ""))

        cliente = self._clientes.por_ids(empresa_id, [venda.cliente_id])[0]
        return VendaDetalhe(
            id=venda.id,
            numero=venda.numero,
            status=venda.status,
            cliente=ClienteDaVenda(cliente.id, cliente.nome, cliente.documento),
            data_venda=venda.data_venda,
            observacao=venda.observacao,
            itens=[ItemDaVendaResumo.de(item) for item in venda.itens],
            total=venda.total,
            confirmada_em=venda.confirmada_em,
            confirmada_por=usuario(venda.confirmada_por),
            cancelada_em=venda.cancelada_em,
            cancelada_por=usuario(venda.cancelada_por),
            motivo_cancelamento=venda.motivo_cancelamento,
            contas_receber=sorted(contas, key=lambda c: c.parcela),
            historico=[
                EventoDoHistorico(r.acao, nomes.get(r.usuario_id, ""), r.ocorrido_em, r.detalhe)
                for r in historico
            ],
            criado_em=venda.criado_em,
            atualizado_em=venda.atualizado_em,
            versao=venda.versao,
        )


def _venda_para_alterar(
    uow: UnidadeDeTrabalho, empresa_id: uuid.UUID, venda_id: uuid.UUID
) -> Venda:
    venda = uow.vendas.buscar_para_atualizacao(empresa_id, venda_id)
    if venda is None:
        raise VendaNaoEncontradaError
    return venda


# =========================================================================== leitura


class ListarVendas(_CasoDeUso):
    """``GET /vendas``: ``q`` por número (igual) ou nome do cliente (contém), ``status``,
    ``clienteId`` e período inclusivo de ``dataVenda``, combinados com E (RN-14)."""

    def executar(self, q: str | None, filtro: FiltroDeVendas) -> Pagina[VendaResumo]:
        if filtro.de is not None and filtro.ate is not None and filtro.de > filtro.ate:
            raise PeriodoInvalidoError
        empresa_id = self._empresa_ativa.obter_id()
        if q:
            numero = int(q) if q.isdigit() and len(q) <= 9 else None
            filtro = FiltroDeVendas(
                status=filtro.status,
                cliente_id=filtro.cliente_id,
                de=filtro.de,
                ate=filtro.ate,
                numero=numero,
                clientes_por_nome=self._clientes.ids_por_nome(empresa_id, q),
                paginacao=filtro.paginacao,
                ordenacao=filtro.ordenacao,
            )
        with self._nova_uow() as uow:
            vendas, total = uow.vendas.listar(empresa_id, filtro)
            ids_clientes = list({v.cliente_id for v in vendas})
            clientes = {
                c.id: ClienteDaVenda(c.id, c.nome, c.documento)
                for c in self._clientes.por_ids(empresa_id, ids_clientes)
            }
            itens = [
                VendaResumo(
                    id=v.id,
                    numero=v.numero,
                    status=v.status,
                    cliente=clientes[v.cliente_id],
                    data_venda=v.data_venda,
                    total=v.total,
                    quantidade_itens=len(v.itens),
                    criado_em=v.criado_em,
                    atualizado_em=v.atualizado_em,
                    versao=v.versao,
                )
                for v in vendas
            ]
        return Pagina(itens, filtro.paginacao.pagina, filtro.paginacao.tamanho, total)


class ObterVenda(_CasoDeUso):
    """``GET /vendas/{id}``: inclui vendas canceladas e rascunhos (RN-11)."""

    def executar(self, venda_id: uuid.UUID) -> VendaDetalhe:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            venda = uow.vendas.buscar(empresa_id, venda_id)
            if venda is None:
                raise VendaNaoEncontradaError
            return self._detalhar(uow, empresa_id, venda)


# =========================================================================== rascunho


class CriarVenda(_CasoDeUso):
    """``POST /vendas``: cria o rascunho com os totais calculados no servidor (RN-04)."""

    def executar(self, dados: DadosDaVenda) -> VendaDetalhe:
        empresa_id = self._empresa_ativa.obter_id()
        self._cliente_ativo(empresa_id, dados.cliente_id)
        linhas = self._linhas(empresa_id, dados.itens)
        data_venda = dados.data_venda or self._hoje()
        with self._nova_uow() as uow:
            venda = Venda.criar_rascunho(
                empresa_id,
                dados.cliente_id,
                data_venda,
                dados.observacao,
                linhas,
                self._relogio.agora(),
            )
            uow.vendas.adicionar(venda)
            uow.commit()
            return self._detalhar(uow, empresa_id, venda, contas=[])


class AtualizarVenda(_CasoDeUso):
    """``PUT /vendas/{id}``: só rascunho, com a ``versao`` lida; substitui todos os itens."""

    def executar(self, venda_id: uuid.UUID, dados: DadosDaVenda, versao: int) -> VendaDetalhe:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            venda = _venda_para_alterar(uow, empresa_id, venda_id)
            # O status vem antes da versão: editar venda confirmada é sempre SALE_INVALID_STATUS.
            venda.conferir_rascunho()
            venda.conferir_versao(versao)
            self._cliente_ativo(empresa_id, dados.cliente_id)
            linhas = self._linhas(empresa_id, dados.itens)
            venda.editar(
                dados.cliente_id,
                dados.data_venda or self._hoje(),
                dados.observacao,
                linhas,
                self._relogio.agora(),
            )
            uow.commit()
            return self._detalhar(uow, empresa_id, venda, contas=[])


class ExcluirVenda(_CasoDeUso):
    """``DELETE /vendas/{id}``: só rascunho (não tem número nem histórico)."""

    def executar(self, venda_id: uuid.UUID) -> None:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            venda = _venda_para_alterar(uow, empresa_id, venda_id)
            venda.conferir_rascunho()
            uow.vendas.remover(venda)
            uow.commit()


# =========================================================================== transições


class ConfirmarVenda(_CasoDeUso):
    """``POST /vendas/{id}/confirmacao`` (RN-07 a RN-09, RN-12), numa única transação."""

    def executar(
        self,
        venda_id: uuid.UUID,
        versao: int,
        parcelas: int,
        primeiro_vencimento: date | None,
        usuario_id: uuid.UUID,
    ) -> VendaDetalhe:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            venda = _venda_para_alterar(uow, empresa_id, venda_id)
            venda.conferir_confirmacao()
            venda.conferir_versao(versao)
            self._revalidar_vinculos(empresa_id, venda)
            vencimento = primeiro_vencimento or venda.data_venda
            if vencimento < venda.data_venda:
                raise PrimeiroVencimentoInvalidoError

            agora = self._relogio.agora()
            numero = uow.numeracao.proximo(empresa_id, TIPO_NUMERACAO)
            venda.confirmar(numero, usuario_id, agora)
            uow.auditoria.registrar(
                RegistroAuditoria(
                    empresa_id, ENTIDADE, venda.id, ACAO_CONFIRMADA, usuario_id, agora
                )
            )
            pedido = PedidoDeContas(
                empresa_id=empresa_id,
                venda_id=venda.id,
                numero_venda=numero,
                cliente_id=venda.cliente_id,
                usuario_id=usuario_id,
                parcelas=dividir_em_parcelas(venda.total, parcelas, vencimento),
            )
            contas = [
                conta
                for implementacao in self._contas_receber
                for conta in implementacao.gerar(uow.transacao, pedido)
            ]
            uow.commit()
            return self._detalhar(uow, empresa_id, venda, contas=contas)


class CancelarVenda(_CasoDeUso):
    """``POST /vendas/{id}/cancelamento`` (RN-10, RN-12): preserva a venda e o histórico e
    cancela as contas a receber em aberto, na mesma transação."""

    def executar(
        self, venda_id: uuid.UUID, versao: int, motivo: str, usuario_id: uuid.UUID
    ) -> VendaDetalhe:
        empresa_id = self._empresa_ativa.obter_id()
        with self._nova_uow() as uow:
            venda = _venda_para_alterar(uow, empresa_id, venda_id)
            venda.conferir_cancelamento()
            venda.conferir_versao(versao)
            if any(
                implementacao.possui_conta_paga(uow.transacao, empresa_id, venda.id)
                for implementacao in self._contas_receber
            ):
                raise VendaComContaPagaError

            agora = self._relogio.agora()
            venda.cancelar(motivo, usuario_id, agora)
            uow.auditoria.registrar(
                RegistroAuditoria(
                    empresa_id, ENTIDADE, venda.id, ACAO_CANCELADA, usuario_id, agora, motivo
                )
            )
            for implementacao in self._contas_receber:
                implementacao.cancelar_em_aberto(uow.transacao, empresa_id, venda.id, usuario_id)
            uow.commit()
            return self._detalhar(uow, empresa_id, venda)

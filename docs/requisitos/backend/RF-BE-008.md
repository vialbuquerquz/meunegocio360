# RF-BE-008 — Contas a receber

> **Branch:** `feat/rf-be-008-contas-receber`  
> **Funcionalidade:** F08 — Contas a Receber (F07 na especificação original)  
> **Serviço:** Núcleo (`meunegocio360-core`).  
> **Depende de:** [RF-BE-002](./RF-BE-002.md) (empresa ativa e perfis), [RF-BE-003](./RF-BE-003.md) (clientes) e [RF-BE-007](./RF-BE-007.md) (vendas, `registro_auditoria` e a porta `ContasReceberDaVenda`).  
> **Consumido por:** [RF-FE-008](../frontend/RF-FE-008.md); [RF-BE-010](./RF-BE-010.md) (fluxo de caixa) e [RF-BE-011](./RF-BE-011.md) (dashboard).

## História de usuário

Como **operador financeiro**, quero **acompanhar as contas a receber, geradas automaticamente pelas vendas ou lançadas manualmente, e dar baixa quando o cliente pagar**, para **saber o que tenho a receber, identificar quem está em atraso e manter o caixa correto**.

## Atores e precondições

- **Atores:** `ADMIN` e `OPERADOR_FINANCEIRO`; e o **sistema** (geração e cancelamento automáticos a partir de [RF-BE-007](./RF-BE-007.md)).
- **Precondições:** empresa ativa; **cliente ativo** cadastrado; para a geração automática, venda confirmada. Sem empresa ativa, a criação retorna `422` `COMPANY_NOT_ACTIVE` (RNF-096).

## Escopo

**Dentro do escopo (obrigatório):**

- Tabela e API de **contas a receber**: listagem filtrada, resumo por situação, lançamento manual, edição limitada, **baixa de pagamento**, **estorno da baixa** e cancelamento.
- **Geração automática** a partir da confirmação de venda e **cancelamento automático** quando a venda é cancelada (implementação da porta `ContasReceberDaVenda`, [RF-BE-007](./RF-BE-007.md)).
- **Situação "vencida"** derivada da data (sem tarefa agendada).
- Criação da tabela `movimento_caixa` e do **caso de uso interno** `RegistrarMovimentoCaixa` (feature `caixa`), usado pela baixa e pelo estorno. A API pública do caixa é entregue por [RF-BE-010](./RF-BE-010.md).
- Alteração de autorização em [RF-BE-003](./RF-BE-003.md): `OPERADOR_FINANCEIRO` passa a **consultar** clientes (somente leitura), necessário para escolher o cliente de uma conta manual.
- A feature registra `VerificadorVinculoCliente` (cliente com contas a receber não pode ser excluído, apenas inativado).

**Fora do escopo:** baixa parcial e juros/multa; renegociação e cobrança (envio de lembretes); formas de pagamento e conciliação bancária; emissão de boleto; contas originadas de ordens de serviço (previstas para o futuro: o campo `origem` e o identificador externo já comportam a extensão).

## Dependências introduzidas

Nenhuma biblioteca nova (RNF-015).

## Premissas assumidas

- **`VENCIDA` é derivada:** o banco guarda `ABERTA`, `PAGA` ou `CANCELADA`; a API devolve a situação **efetiva** `VENCIDA` quando a conta está `ABERTA` e o `vencimento` é **anterior a hoje** no fuso da empresa ([RF-BE-002](./RF-BE-002.md), RN-05). Vencer **hoje** não é estar vencida. Assim nenhuma rotina precisa rodar à meia-noite.
- **Baixa total:** o pagamento quita o valor integral da conta.
- **Datas de negócio** (`vencimento`, `dataPagamento`) trafegam como `AAAA-MM-DD`; instantes seguem RNF-033.

## Regras de negócio

| ID | Regra |
| --- | --- |
| RN-01 | Toda conta a receber pertence à empresa ativa (`empresa_id`, RNF-096), resolvida no servidor. |
| RN-02 | Campos: `clienteId` (obrigatório, cliente **ativo** da empresa, `422` `CUSTOMER_INVALID`), `descricao` (obrigatória, 3 a 200), `valor` (decimal em *string*, **maior que zero**, até 2 casas, máximo `9999999999.99`) e `vencimento` (data). |
| RN-03 | **Situações efetivas:** `ABERTA` (a vencer ou vencendo hoje), `VENCIDA` (aberta com `vencimento` anterior a hoje), `PAGA` e `CANCELADA`. Transições: `ABERTA/VENCIDA → PAGA` (baixa), `PAGA → ABERTA` (estorno da baixa), `ABERTA/VENCIDA → CANCELADA` (cancelamento). `CANCELADA` é final. Operação incompatível retorna `422` `RECEIVABLE_INVALID_STATUS`. |
| RN-04 | **Origem:** `MANUAL` (lançada pelo financeiro) ou `VENDA` (gerada por [RF-BE-007](./RF-BE-007.md), com `vendaId`). A estrutura reserva espaço para `ORDEM_SERVICO` no futuro (identificador externo sem chave estrangeira, RNF-090). |
| RN-05 | **Geração automática:** a confirmação da venda cria **1 a 12 contas** (parcelas), com `descricao` "Venda nº {numero} — parcela {n}/{total}", `parcela` `n/total`, o `clienteId` da venda e os valores e vencimentos definidos em [RF-BE-007 (RN-08)](./RF-BE-007.md#regras-de-negócio). A soma das parcelas é igual ao total da venda. `UNIQUE (venda_id, parcela_numero)` impede geração duplicada. |
| RN-06 | **Baixa:** `POST /contas-receber/{id}/baixa` exige `dataPagamento` (**não futura** no fuso da empresa) e `versao`. Na **mesma transação** altera a conta para `PAGA`, grava `dataPagamento`, cria **um** movimento de caixa de **entrada** (`origem` `CONTA_RECEBER`, valor da conta, data = `dataPagamento`, descrição = a da conta) e registra auditoria. Não há baixa sem movimento nem movimento sem baixa. |
| RN-07 | **Sem lançamento duplicado:** repetir a baixa de conta já `PAGA` retorna `422` `RECEIVABLE_INVALID_STATUS` e **não** cria movimento. Baixas simultâneas da mesma conta resultam em **um** movimento: a segunda falha por `409` `VERSION_CONFLICT`. Como reforço no banco, `UNIQUE (conta_receber_id, sequencia_baixa)` em `movimento_caixa` (a conta guarda `sequencia_baixa`, incrementada a cada baixa) impede dois movimentos para a mesma baixa. Violação do índice é traduzida para `409` `CASH_MOVEMENT_DUPLICATE`, nunca `500` (RNF-BE-15). |
| RN-08 | **Estorno da baixa:** `POST /contas-receber/{id}/estorno` (somente conta `PAGA`; `motivo` de 5 a 300 caracteres e `versao`) cria um movimento de **saída** que estorna o de entrada (`estorna_movimento_id`, data = hoje no fuso da empresa), volta a conta para `ABERTA` (ou `VENCIDA`, se o vencimento já passou), limpa `dataPagamento` e registra auditoria. O movimento original **não é alterado** (RF-BE-010). Uma nova baixa gera outro movimento (nova `sequencia_baixa`). |
| RN-09 | **Edição** (`PUT`) só em conta `ABERTA`/`VENCIDA`, com `versao`. Conta `MANUAL`: PODE alterar `clienteId`, `descricao`, `valor` e `vencimento`. Conta `VENDA`: PODE alterar apenas `vencimento` e `descricao` (o valor e o cliente vêm da venda). |
| RN-10 | **Cancelamento:** `POST /contas-receber/{id}/cancelamento` (`motivo` de 5 a 300 e `versao`) só em conta `ABERTA`/`VENCIDA` de origem `MANUAL`; conta de origem `VENDA` só é cancelada pelo **cancelamento da venda** (`422` `RECEIVABLE_LINKED_TO_SALE` ao tentar direto). Grava `canceladaEm`, `canceladaPor`, `motivoCancelamento` e auditoria. Contas nunca são excluídas. |
| RN-11 | **Cancelamento da venda:** ao receber o pedido de [RF-BE-007 (RN-10)](./RF-BE-007.md#regras-de-negócio), a porta cancela as contas `ABERTA`/`VENCIDA` da venda (auditoria com o usuário que cancelou a venda) e **recusa** se houver conta `PAGA` (`SALE_HAS_PAID_RECEIVABLES`). |
| RN-12 | **Inadimplência:** conta `VENCIDA` é a base do indicador de inadimplência do dashboard ([RF-BE-011](./RF-BE-011.md)); o resumo (`/contas-receber/resumo`) já a separa das contas a vencer. |
| RN-13 | **Listagem:** `q` procura por descrição ou nome do cliente (contém, sem distinguir maiúsculas e acentos, RNF-BE-26). Filtros combinam (E). Ordenação padrão: `vencimento` crescente. |
| RN-14 | **Vínculos:** cliente com conta a receber (em qualquer situação) NÃO pode ser excluído, apenas inativado (`CUSTOMER_HAS_HISTORY`, RNF-097), por `VerificadorVinculoCliente`. |
| RN-15 | **Auditoria:** criação, baixa, estorno de baixa e cancelamento gravam `registro_auditoria` ([RF-BE-007](./RF-BE-007.md#modelo-de-dados)) com usuário (ou "Sistema" para as geradas pela venda) e instante UTC, sem dados pessoais (RNF-025). |

## Matriz de autorização

| Operação | `ADMIN` | `OPERADOR_COMERCIAL` | `OPERADOR_FINANCEIRO` |
| --- | :---: | :---: | :---: |
| Listar, consultar, resumir, lançar, editar, baixar, estornar e cancelar | ✔ | ✘ (`403`) | ✔ |
| Geração e cancelamento automáticos pela venda (sistema) | ✔ (efeito da ação do usuário na venda) | ✔ (idem) | — |
| `GET /clientes` e `GET /clientes/{id}` ([RF-BE-003](./RF-BE-003.md)) | ✔ | ✔ | ✔ (**somente leitura**, novo) |

## Contrato da API

Caminhos sob `/api/v1`, autenticados.

| Método e caminho | Descrição |
| --- | --- |
| `GET /contas-receber` | Listagem paginada. Parâmetros: `q`, `status` (`ABERTA`, `VENCIDA`, `PAGA`, `CANCELADA`, `EM_ABERTO` = aberta + vencida, `TODAS`; padrão `EM_ABERTO`), `clienteId`, `origem` (`MANUAL`, `VENDA`), `vendaId`, `vencimentoDe` e `vencimentoAte` (inclusivos), `page`, `size`, `sort` (`vencimento`, `valor`, `criadoEm`; padrão `vencimento,asc`). |
| `GET /contas-receber/resumo` | Totais do conjunto filtrado por `q`, `clienteId`, `origem`, `vendaId`, `vencimentoDe` e `vencimentoAte` (**ignora** `status`), por situação efetiva: `{ "ABERTA": { "quantidade": 3, "total": "450.00" }, "VENCIDA": {…}, "PAGA": {…}, "CANCELADA": {…} }`. |
| `POST /contas-receber` | Lançamento manual. `201` com `Location`. |
| `GET /contas-receber/{id}` | Consulta com histórico de auditoria. `404` `RECEIVABLE_NOT_FOUND`. |
| `PUT /contas-receber/{id}` | Edição (RN-09), com `versao`. |
| `POST /contas-receber/{id}/baixa` | Corpo `{ "dataPagamento": "2026-12-12", "versao": 0 }`. `200` com a conta `PAGA`. |
| `POST /contas-receber/{id}/estorno` | Corpo `{ "motivo": "Cheque devolvido", "versao": 1 }`. `200`. |
| `POST /contas-receber/{id}/cancelamento` | Corpo `{ "motivo": "Lançamento em duplicidade", "versao": 0 }`. `200`. |

Objeto de conta a receber:

```json
{
  "id": "e7f8a9b0-1111-4222-8333-444455556666",
  "origem": "VENDA",
  "venda": { "id": "0b6c3f4e-8d21-4a77-9c1e-5a2d7e9f1a30", "numero": 128 },
  "cliente": { "id": "6c1f0a52-3b7e-4f0e-9a3e-2f7a1d5b8c90", "nome": "Maria da Silva", "documento": "52998224725" },
  "descricao": "Venda nº 128 — parcela 1/3",
  "parcela": { "numero": 1, "total": 3 },
  "valor": "100.00",
  "vencimento": "2027-01-10",
  "status": "ABERTA",
  "diasEmAtraso": 0,
  "dataPagamento": null,
  "movimentoCaixaId": null,
  "canceladaEm": null,
  "canceladaPor": null,
  "motivoCancelamento": null,
  "historico": [ { "acao": "CONTA_RECEBER_CRIADA", "usuario": "Sistema", "ocorridoEm": "2026-12-10T14:30:00Z", "detalhe": null } ],
  "criadoEm": "2026-12-10T14:30:00Z",
  "atualizadoEm": "2026-12-10T14:30:00Z",
  "versao": 0
}
```

`venda` e `parcela` são nulos em contas manuais; `diasEmAtraso` é o número de dias entre o vencimento e hoje quando `VENCIDA`, senão `0`; `movimentoCaixaId` é o movimento da baixa vigente.

### Erros (`application/problem+json`)

| Situação | Status | `code` |
| --- | --- | --- |
| Campo inválido (valor ≤ 0, vencimento ausente, `dataPagamento` futura, motivo curto) | `400` | `VALIDATION_ERROR` |
| Sem empresa ativa | `422` | `COMPANY_NOT_ACTIVE` |
| Cliente inexistente ou inativo | `422` | `CUSTOMER_INVALID` |
| Operação incompatível com a situação (baixar conta paga, editar conta cancelada, estornar conta aberta) | `422` | `RECEIVABLE_INVALID_STATUS` |
| Cancelar ou alterar valor de conta de origem `VENDA` | `422` | `RECEIVABLE_LINKED_TO_SALE` |
| Movimento de caixa duplicado para a mesma baixa | `409` | `CASH_MOVEMENT_DUPLICATE` |
| Conta inexistente | `404` | `RECEIVABLE_NOT_FOUND` |
| `versao` desatualizada | `409` | `VERSION_CONFLICT` |
| Perfil sem permissão | `403` | `ACCESS_DENIED` |

## Modelo de dados

Migrations (nomes ilustrativos; o número segue a sequência real), em PostgreSQL.

**`conta_receber`:**

| Coluna | Tipo | Restrições |
| --- | --- | --- |
| `id` | `UUID` | PK |
| `empresa_id` | `UUID` | `NOT NULL`, FK para `empresa` |
| `cliente_id` | `UUID` | `NOT NULL`, FK para `cliente`, indexada |
| `venda_id` | `UUID` | `NULL`, FK para `venda`, indexada |
| `origem` | `VARCHAR(15)` | `NOT NULL`, `CHECK (origem IN ('MANUAL','VENDA'))` (extensível) |
| `origem_externa_id` | `UUID` | `NULL`; reservado a serviços futuros, **sem** FK (RNF-090) |
| `descricao` | `VARCHAR(200)` | `NOT NULL` |
| `parcela_numero`, `parcela_total` | `SMALLINT` | `NULL`; ambos nulos ou ambos preenchidos |
| `valor` | `NUMERIC(12,2)` | `NOT NULL`, `CHECK (valor > 0)` |
| `vencimento` | `DATE` | `NOT NULL` |
| `status` | `VARCHAR(10)` | `NOT NULL`, `CHECK (status IN ('ABERTA','PAGA','CANCELADA'))` (`VENCIDA` não é gravada) |
| `data_pagamento` | `DATE` | `NULL`; `CHECK ((status = 'PAGA') = (data_pagamento IS NOT NULL))` |
| `sequencia_baixa` | `INTEGER` | `NOT NULL`, padrão `0` |
| `cancelada_em`, `cancelada_por`, `motivo_cancelamento` | `TIMESTAMPTZ`, `UUID`, `VARCHAR(300)` | `NULL`; obrigatórios juntos quando `CANCELADA` |
| `criado_em`, `atualizado_em`, `versao` | conforme RNF-BE-22 | `NOT NULL` |

`UNIQUE (venda_id, parcela_numero)`. Índices: `(empresa_id, status, vencimento)`, `(empresa_id, cliente_id)` e `(venda_id)`.

**`movimento_caixa`** (criada aqui, **append-only**, exposta por [RF-BE-010](./RF-BE-010.md)):

| Coluna | Tipo | Restrições |
| --- | --- | --- |
| `id` | `UUID` | PK |
| `empresa_id` | `UUID` | `NOT NULL`, FK para `empresa` |
| `tipo` | `VARCHAR(7)` | `NOT NULL`, `CHECK (tipo IN ('ENTRADA','SAIDA'))` |
| `valor` | `NUMERIC(12,2)` | `NOT NULL`, `CHECK (valor > 0)` (o sinal vem do `tipo`) |
| `data_movimento` | `DATE` | `NOT NULL` |
| `descricao` | `VARCHAR(200)` | `NOT NULL` |
| `origem` | `VARCHAR(15)` | `NOT NULL`, `CHECK (origem IN ('MANUAL','CONTA_RECEBER','CONTA_PAGAR','ESTORNO'))` |
| `conta_receber_id` | `UUID` | `NULL`, FK para `conta_receber`; presente quando a origem (ou o estornado) é conta a receber |
| `sequencia_baixa` | `INTEGER` | `NULL`; `UNIQUE (conta_receber_id, sequencia_baixa)` |
| `estorna_movimento_id` | `UUID` | `NULL`, FK para `movimento_caixa`, **`UNIQUE`** (um movimento só é estornado uma vez) |
| `criado_por` | `UUID` | `NOT NULL`, FK para `usuario` |
| `criado_em` | `TIMESTAMPTZ` | `NOT NULL` |

**Sem** `atualizado_em` e `versao` (exceção justificada ao RNF-BE-22): o movimento nunca é alterado. Índices `(empresa_id, data_movimento)` e `(empresa_id, tipo, data_movimento)`. A aplicação NÃO oferece `UPDATE` nem `DELETE`, e o banco DEVERIA rejeitá-los por *trigger*. [RF-BE-009](./RF-BE-009.md) acrescenta `conta_pagar_id` e a restrição equivalente por migration própria.

## Critérios de aceite

```gherkin
Cenário: Geração automática ao confirmar a venda
  Dado uma venda de "300.00" em rascunho
  Quando confirmo com 3 parcelas e primeiroVencimento "2027-01-10"
  Então existem 3 contas a receber de origem VENDA, ABERTA, de "100.00", com a descrição "Venda nº N — parcela n/3"
  E a soma das parcelas é igual ao total da venda
  E uma venda de "100.00" em 3 parcelas gera "33.33", "33.33" e "33.34"

Cenário: Não há geração duplicada
  Dado uma venda já confirmada com contas geradas
  Quando a confirmação é repetida
  Então recebo 422 SALE_INVALID_STATUS e nenhuma conta nova é criada

Cenário: Lançamento manual
  Dado que estou autenticado como OPERADOR_FINANCEIRO e existe um cliente ativo
  Quando envio POST /api/v1/contas-receber com clienteId, descricao "Serviço avulso", valor "250.00" e vencimento futuro
  Então recebo 201 com status ABERTA, origem MANUAL e venda nula

Cenário: Validações do lançamento
  Quando envio valor "0", valor "10,5" ou descrição vazia
  Então recebo 400 com code VALIDATION_ERROR e o campo correspondente
  E cliente inativo retorna 422 com code CUSTOMER_INVALID

Cenário: Conta vencida é derivada da data
  Dado uma conta ABERTA com vencimento ontem e outra com vencimento hoje
  Quando envio GET /api/v1/contas-receber
  Então a primeira é retornada com status VENCIDA e diasEmAtraso 1, e a segunda com status ABERTA
  E GET ?status=VENCIDA retorna somente a primeira

Cenário: Baixa cria o movimento de caixa
  Dado uma conta ABERTA de "250.00"
  Quando envio POST /api/v1/contas-receber/{id}/baixa com dataPagamento de hoje e a versao atual
  Então recebo 200 com status PAGA e dataPagamento
  E existe exatamente 1 movimento de caixa ENTRADA de "250.00", origem CONTA_RECEBER e data igual à dataPagamento
  E o histórico da conta registra a baixa com usuário e instante

Cenário: Baixa repetida não duplica o lançamento
  Dado uma conta PAGA
  Quando envio novamente a baixa
  Então recebo 422 com code RECEIVABLE_INVALID_STATUS e o número de movimentos não muda

Cenário: Baixas simultâneas
  Dado duas requisições de baixa simultâneas com a mesma versao
  Então uma retorna 200 e a outra 409 com code VERSION_CONFLICT
  E existe um único movimento de caixa para a baixa

Cenário: Data de pagamento futura
  Quando envio dataPagamento posterior a hoje
  Então recebo 400 com code VALIDATION_ERROR e nenhuma baixa é feita

Cenário: Estorno da baixa
  Dado uma conta PAGA com seu movimento de entrada
  Quando envio POST /api/v1/contas-receber/{id}/estorno com motivo
  Então a conta volta a ABERTA (ou VENCIDA, se o vencimento passou) sem dataPagamento
  E é criado um movimento SAIDA que estorna o de entrada, sem alterar o movimento original
  E uma nova baixa cria outro movimento de entrada, sem violar a unicidade

Cenário: Estorno de conta não paga
  Dado uma conta ABERTA
  Quando envio o estorno
  Então recebo 422 com code RECEIVABLE_INVALID_STATUS

Cenário: Edição limitada pela origem
  Quando altero o valor de uma conta de origem VENDA
  Então recebo 422 com code RECEIVABLE_LINKED_TO_SALE
  E alterar apenas o vencimento é permitido
  E em conta MANUAL ABERTA todos os campos da RN-09 são editáveis

Cenário: Cancelamento de conta manual
  Dado uma conta MANUAL ABERTA
  Quando cancelo com motivo "Lançamento em duplicidade"
  Então recebo 200 com status CANCELADA, canceladaEm e canceladaPor, e ela continua consultável
  E conta PAGA ou já CANCELADA retorna 422 RECEIVABLE_INVALID_STATUS

Cenário: Conta de venda não é cancelada diretamente
  Dado uma conta de origem VENDA
  Quando tento cancelá-la
  Então recebo 422 com code RECEIVABLE_LINKED_TO_SALE

Cenário: Cancelamento da venda cancela as contas em aberto
  Dado uma venda com 3 contas ABERTA
  Quando a venda é cancelada
  Então as 3 contas ficam CANCELADA, com auditoria do usuário que cancelou a venda
  E, havendo conta PAGA, a venda não é cancelada (SALE_HAS_PAID_RECEIVABLES)

Cenário: Resumo por situação
  Dado contas a vencer, vencidas, pagas e canceladas
  Quando envio GET /api/v1/contas-receber/resumo
  Então recebo quantidade e total de cada situação, sem considerar o filtro de status
  E os totais coincidem com a soma da listagem filtrada pela mesma situação

Cenário: Filtros e paginação
  Quando envio GET ?status=TODAS&clienteId={id}&vencimentoDe=2026-12-01&vencimentoAte=2026-12-31&q=maria
  Então recebo somente contas que atendem a todos os filtros, paginadas, com o intervalo inclusivo

Cenário: Cliente com conta não pode ser excluído
  Dado um cliente com conta a receber
  Quando envio DELETE /api/v1/clientes/{id}
  Então recebo 422 com code CUSTOMER_HAS_HISTORY

Cenário: Financeiro consulta clientes em modo leitura
  Dado que estou autenticado como OPERADOR_FINANCEIRO
  Quando envio GET /api/v1/clientes
  Então recebo 200
  E POST, PUT, PATCH e DELETE em /clientes retornam 403 com code ACCESS_DENIED

Cenário: Perfil comercial não acessa contas a receber
  Dado que estou autenticado como OPERADOR_COMERCIAL
  Quando envio GET /api/v1/contas-receber
  Então recebo 403 com code ACCESS_DENIED

Cenário: Sem empresa ativa
  Dado que não existe empresa ativa
  Quando tento lançar uma conta
  Então recebo 422 com code COMPANY_NOT_ACTIVE
```

## Requisitos não funcionais com destaque neste requisito

RNF-096, RNF-097, RNF-033, RNF-025, RNF-054, RNF-BE-04, RNF-BE-05, RNF-BE-15, RNF-BE-16, RNF-BE-23, RNF-BE-26, RNF-BE-28, RNF-BE-47.

## Testes previstos

Implementados na fase de testes (RNF-016). Até lá, os critérios de aceite são verificados manualmente na Swagger UI.

- **Unitários:** situação efetiva por data e fuso (virada de dia, vencimento hoje), transições (RN-03), baixa/estorno/cancelamento, edição por origem (RN-09), divisão de parcelas, com relógio **simulado**.
- **Web (`TestClient` do FastAPI):** matriz de perfis (inclusive leitura de clientes pelo financeiro), formato dos erros, valores como *string*.
- **Integração (Testcontainers com PostgreSQL):** atomicidade baixa + movimento + auditoria, unicidade por `(conta_receber_id, sequencia_baixa)` e por `estorna_movimento_id`, baixas concorrentes (duas threads), `CHECK`s, geração e cancelamento pela venda.

## Pontos de atenção ao revisar código gerado por IA

- Status `VENCIDA` gravado no banco e mantido por tarefa agendada; comparação de datas no fuso do servidor em vez do da empresa; vencimento "hoje" tratado como vencido.
- Baixa que altera o status e **não** cria o movimento (ou o contrário) por estarem em transações diferentes; baixa sem idempotência (duplo clique gera dois movimentos); `409`/`422` trocados por `500` na violação de unicidade.
- Estorno que **edita** ou apaga o movimento original, em vez de criar o lançamento oposto.
- Valor como `float`; `valor` aceito `0` ou negativo; parcelas cuja soma difere do total da venda (resíduo perdido).
- Cancelamento de conta de venda sem passar pela venda; cancelamento da venda ignorando contas pagas.
- Exclusão de conta (`DELETE`) "para limpar" lançamentos; contas sem auditoria.
- Acesso do `OPERADOR_COMERCIAL`; `OPERADOR_FINANCEIRO` com permissão de escrita em clientes (a alteração é só de leitura).
- A feature `conta_receber` acessando tabelas de `venda` ou `cliente` diretamente (RNF-BE-05); a venda importando classes internas da conta.
- Nome do cliente ou outros dados pessoais gravados em `descricao` do movimento ou na auditoria (RNF-025).

## Extensões opcionais (desafios)

1. Baixa parcial (pagamento de parte do valor) com saldo restante.
2. Juros e multa por atraso, calculados sobre a conta vencida.
3. Relatório de contas por cliente com envio de lembrete de cobrança.

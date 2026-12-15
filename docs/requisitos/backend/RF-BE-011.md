# RF-BE-011 — Dashboard comercial e financeiro

> **Branch:** `feat/rf-be-011-dashboard`  
> **Funcionalidade:** F11 — Dashboard Comercial e Financeiro (F10 na especificação original)  
> **Serviço:** Núcleo (`meunegocio360-core`).  
> **Depende de:** [RF-BE-002](./RF-BE-002.md) (empresa ativa e perfis), [RF-BE-003](./RF-BE-003.md) (clientes), [RF-BE-007](./RF-BE-007.md) (vendas), [RF-BE-008](./RF-BE-008.md) (contas a receber) e [RF-BE-009](./RF-BE-009.md) (contas a pagar).  
> **Consumido por:** [RF-FE-011](../frontend/RF-FE-011.md).

## História de usuário

Como **administrador**, quero **um painel com faturamento, contas a receber, contas a pagar, inadimplência e principais clientes, filtrável por período, cliente e situação**, para **acompanhar a saúde comercial e financeira do negócio e decidir com números confiáveis**.

## Atores e precondições

- **Ator:** `ADMIN`.
- **Precondições:** empresa ativa e dados mínimos de vendas e de financeiro cadastrados. Sem dados, a API responde com valores zerados e listas vazias (não é erro).

## Escopo

**Dentro do escopo (obrigatório):** um endpoint **somente de leitura** que consolida os indicadores do núcleo, com filtros de **período**, **cliente** e **situação**, e a definição **exata e verificável** de cada indicador (seção "Definição dos indicadores"), acompanhada de consultas SQL de sanidade e de um conjunto de dados de referência.

**Fora do escopo:** gráficos e séries históricas (a API devolve totais, não séries), indicadores do fluxo de caixa (já em [RF-BE-010](./RF-BE-010.md)), comparação com período anterior, metas, indicadores de ordens de serviço e de estoque, exportação e agendamento de relatórios, *cache* e tabelas pré-agregadas.

## Dependências introduzidas

Nenhuma biblioteca nova (RNF-015). A feature `dashboard` NÃO acessa tabelas de outras features (RNF-BE-05): cada feature de origem expõe uma **porta de consulta somente leitura** (`ConsultaFaturamento` em `venda`, `ConsultaContasReceber` em `conta_receber` e `ConsultaContasPagar` em `conta_pagar`), que podem executar agregações SQL próprias. O `dashboard` só compõe as respostas.

## Premissas assumidas

Pontos que a especificação deixa abertos, resolvidos aqui:

- **Campo de data de cada indicador:** faturamento usa `dataVenda`; contas a receber, contas a pagar e inadimplência usam o **`vencimento`** (mesmo para as contas já pagas), de modo que um único período descreve a mesma "janela" nas contas.
- **Data de referência** (`dataReferencia`, padrão: hoje no fuso da empresa, [RF-BE-002](./RF-BE-002.md) RN-05) decide o que está **vencido** (`vencimento < dataReferencia`). Ela permite repetir uma consulta manual no mesmo dia e comparar números.
- **Filtro `situacao`** aplica-se **somente** aos blocos de contas a receber e a pagar; **faturamento**, **inadimplência** e **principais clientes** não o usam (inadimplência é, por definição, a situação "vencida").
- **Filtro `clienteId`** aplica-se a faturamento, contas a receber, inadimplência e principais clientes. **Contas a pagar não têm cliente** e nunca são filtradas por ele (a resposta informa isso em `filtrosAplicados`).
- **Contas canceladas** nunca compõem nenhum indicador de conta; **vendas canceladas e rascunhos** nunca compõem faturamento (especificação).
- Datas de negócio trafegam como `AAAA-MM-DD`; valores como *string* decimal (RNF-033).

## Definição dos indicadores

`E` = empresa ativa; `[de, ate]` = período **inclusivo**; `R` = `dataReferencia`; `C` = cliente (quando informado).

| Indicador | Definição |
| --- | --- |
| **Faturamento** | Soma de `total` das vendas `CONFIRMADA` com `dataVenda` em `[de, ate]` (e `cliente = C`). `quantidadeVendas` = quantas são; `ticketMedio` = faturamento ÷ quantidade, 2 casas, `HALF_UP` (`"0.00"` se não houver vendas). |
| **Contas a receber** | Contas `ABERTA` ou `PAGA` com `vencimento` em `[de, ate]` (e `cliente = C`), classificadas em: `aVencer` (`ABERTA` e `vencimento ≥ R`), `vencido` (`ABERTA` e `vencimento < R`) e `pago` (`PAGA`). `totalEmAberto` = `aVencer + vencido`. Cada grupo traz `quantidade` e `valor`. |
| **Contas a pagar** | Mesma definição, sobre contas a pagar, **sem** filtro de cliente. |
| **Inadimplência** | `valorVencido` e `quantidadeContas` = contas a receber `ABERTA` com `vencimento < R` e em `[de, ate]` (e `cliente = C`); `clientesInadimplentes` = clientes distintos dessas contas; `taxa` (percentual) = `valorVencido ÷ base × 100`, 2 casas, `HALF_UP`, em que **base** = valor das contas `ABERTA` ou `PAGA` com `vencimento` entre `de` e o **menor** entre `ate` e `R − 1 dia` (o que já deveria ter sido recebido); `"0.00"` se a base for zero. |
| **Principais clientes** | Clientes com maior faturamento no período (mesmas vendas do faturamento), em ordem decrescente de `faturamento` e, no empate, crescente de nome, limitado a `topClientes` (1 a 10; padrão 5). |

Efeito de `situacao` (`TODAS`, `ABERTA`, `VENCIDA`, `PAGA`; padrão `TODAS`) nos blocos de contas: apenas o(s) grupo(s) correspondente(s) é(são) preenchido(s); os demais voltam com `quantidade` 0 e `valor` `"0.00"`. `ABERTA` = `aVencer`; `VENCIDA` = `vencido`; `PAGA` = `pago`.

## Regras de negócio

| ID | Regra |
| --- | --- |
| RN-01 | Todos os indicadores consideram apenas a empresa ativa (`empresa_id`, RNF-096), resolvida no servidor. |
| RN-02 | Os indicadores seguem **exatamente** a seção "Definição dos indicadores". Qualquer divergência com a consulta manual (seção "Consultas de sanidade") é defeito. |
| RN-03 | **Vendas canceladas** (e rascunhos) NUNCA somam faturamento nem entram no ranking de clientes, mas continuam consultáveis em [RF-BE-007](./RF-BE-007.md). |
| RN-04 | **Contas canceladas** NUNCA somam em contas a receber, a pagar nem inadimplência. |
| RN-05 | **Contas a pagar** e **contas a receber** são calculadas em consultas **separadas** e devolvidas em blocos distintos; nenhum total mistura os dois (reforça [RF-BE-009 (RN-10)](./RF-BE-009.md#regras-de-negócio)). |
| RN-06 | **Validação dos filtros:** `de` e `ate` são opcionais (padrão: primeiro dia do mês corrente e hoje), com `de ≤ ate` e intervalo de até 366 dias (`400` `VALIDATION_ERROR`); `clienteId` DEVE existir na empresa (`422` `CUSTOMER_INVALID`; cliente **inativo** é aceito, pois pode ter histórico); `situacao` e `topClientes` fora dos valores permitidos retornam `400` `VALIDATION_ERROR`. |
| RN-07 | **Consistência:** a resposta é calculada em uma única leitura consistente (uma transação somente leitura), para que os blocos reflitam o mesmo instante (`geradoEm`). |
| RN-08 | **Valores** sempre em *string* decimal; somas feitas no banco (`NUMERIC`) e com `Decimal`, nunca em `float`. |
| RN-09 | **Somente leitura:** o endpoint não altera dados e NÃO grava auditoria; não expõe documentos, e-mails nem telefones de clientes (apenas `id` e `nome`, RNF-025). |
| RN-10 | **Desempenho:** a consulta DEVERIA responder em p95 ≤ 500 ms com a base de teste (RNF-053), apoiada pelos índices `(empresa_id, status, data_venda)` de `venda` e `(empresa_id, status, vencimento)` das contas. |

## Matriz de autorização

| Operação | `ADMIN` | `OPERADOR_COMERCIAL` | `OPERADOR_FINANCEIRO` |
| --- | :---: | :---: | :---: |
| Consultar o dashboard | ✔ | ✘ (`403`) | ✘ (`403`) |

## Contrato da API

Caminho sob `/api/v1`, autenticado.

### `GET /dashboard/comercial-financeiro`

Parâmetros: `de`, `ate`, `clienteId`, `situacao` (`TODAS`, `ABERTA`, `VENCIDA`, `PAGA`), `dataReferencia` e `topClientes`. Resposta `200`:

```json
{
  "filtrosAplicados": {
    "de": "2026-12-01",
    "ate": "2026-12-31",
    "dataReferencia": "2026-12-15",
    "clienteId": null,
    "situacao": "TODAS",
    "contasPagarFiltradasPorCliente": false
  },
  "geradoEm": "2026-12-15T13:00:00Z",
  "faturamento": { "total": "1500.00", "quantidadeVendas": 2, "ticketMedio": "750.00" },
  "contasReceber": {
    "aVencer": { "quantidade": 2, "valor": "500.00" },
    "vencido": { "quantidade": 2, "valor": "350.00" },
    "pago": { "quantidade": 1, "valor": "200.00" },
    "totalEmAberto": { "quantidade": 4, "valor": "850.00" }
  },
  "contasPagar": {
    "aVencer": { "quantidade": 1, "valor": "800.00" },
    "vencido": { "quantidade": 1, "valor": "1200.00" },
    "pago": { "quantidade": 1, "valor": "400.00" },
    "totalEmAberto": { "quantidade": 2, "valor": "2000.00" }
  },
  "inadimplencia": { "valorVencido": "350.00", "quantidadeContas": 2, "clientesInadimplentes": 2, "taxa": "63.64" },
  "principaisClientes": [
    { "cliente": { "id": "6c1f0a52-3b7e-4f0e-9a3e-2f7a1d5b8c90", "nome": "Cliente A" }, "faturamento": "1000.00", "quantidadeVendas": 1 },
    { "cliente": { "id": "7d2a1b63-4c8f-4a1f-8b4f-3a8b2e6c9d01", "nome": "Cliente B" }, "faturamento": "500.00", "quantidadeVendas": 1 }
  ]
}
```

### Erros (`application/problem+json`)

| Situação | Status | `code` |
| --- | --- | --- |
| Parâmetro inválido (`de` > `ate`, intervalo maior que 366 dias, `situacao` ou `topClientes` fora do permitido, data malformada) | `400` | `VALIDATION_ERROR` |
| Sem empresa ativa | `422` | `COMPANY_NOT_ACTIVE` |
| `clienteId` inexistente na empresa | `422` | `CUSTOMER_INVALID` |
| Perfil sem permissão | `403` | `ACCESS_DENIED` |

## Modelo de dados

**Nenhuma tabela nova** e nenhuma coluna alterada. Se faltar, a migration deste requisito acrescenta os índices `(empresa_id, cliente_id, data_venda)` em `venda` e `(empresa_id, cliente_id, vencimento)` em `conta_receber` (para o filtro por cliente), sem editar migrations aplicadas (RNF-BE-20).

## Consultas de sanidade (SQL)

Usadas no teste manual: rodam no PostgreSQL com os mesmos filtros e DEVEM produzir os mesmos números da API. Parâmetros: `:e` (empresa), `:de`, `:ate`, `:ref` (data de referência) e `:c` (cliente, ou `NULL`).

```sql
-- Faturamento (e quantidade de vendas)
SELECT COALESCE(SUM(total), 0) AS faturamento, COUNT(*) AS quantidade
FROM venda
WHERE empresa_id = :e AND status = 'CONFIRMADA'
  AND data_venda BETWEEN :de AND :ate
  AND (:c IS NULL OR cliente_id = :c);

-- Contas a receber por grupo (para contas a pagar: trocar a tabela e remover o filtro de cliente)
SELECT CASE WHEN status = 'PAGA' THEN 'PAGO'
            WHEN vencimento < :ref THEN 'VENCIDO'
            ELSE 'A_VENCER' END AS grupo,
       COUNT(*) AS quantidade, COALESCE(SUM(valor), 0) AS valor
FROM conta_receber
WHERE empresa_id = :e AND status IN ('ABERTA', 'PAGA')
  AND vencimento BETWEEN :de AND :ate
  AND (:c IS NULL OR cliente_id = :c)
GROUP BY 1;

-- Inadimplência: valor vencido, contas e clientes
SELECT COALESCE(SUM(valor), 0) AS valor_vencido, COUNT(*) AS contas,
       COUNT(DISTINCT cliente_id) AS clientes
FROM conta_receber
WHERE empresa_id = :e AND status = 'ABERTA' AND vencimento < :ref
  AND vencimento BETWEEN :de AND :ate
  AND (:c IS NULL OR cliente_id = :c);

-- Inadimplência: base da taxa (o que já deveria ter sido recebido)
SELECT COALESCE(SUM(valor), 0) AS base
FROM conta_receber
WHERE empresa_id = :e AND status IN ('ABERTA', 'PAGA')
  AND vencimento BETWEEN :de AND LEAST(:ate, :ref - 1)
  AND (:c IS NULL OR cliente_id = :c);
-- taxa = ROUND(valor_vencido * 100.0 / NULLIF(base, 0), 2)

-- Principais clientes
SELECT c.nome, SUM(v.total) AS faturamento, COUNT(*) AS vendas
FROM venda v JOIN cliente c ON c.id = v.cliente_id
WHERE v.empresa_id = :e AND v.status = 'CONFIRMADA'
  AND v.data_venda BETWEEN :de AND :ate
  AND (:c IS NULL OR v.cliente_id = :c)
GROUP BY c.id, c.nome
ORDER BY faturamento DESC, c.nome ASC
LIMIT :n;
```

### Conjunto de dados de referência

Para o teste de sanidade, carregar (no ambiente `dev`, RNF-BE-24) os dados abaixo e consultar com `de=2026-12-01`, `ate=2026-12-31`, `dataReferencia=2026-12-15`.

| Venda | Cliente | Data | Status | Total |
| --- | --- | --- | --- | ---: |
| V1 | A | 2026-12-03 | `CONFIRMADA` | 1000.00 |
| V2 | B | 2026-12-10 | `CONFIRMADA` | 500.00 |
| V3 | A | 2026-12-05 | `CANCELADA` | 300.00 |
| V4 | B | 2026-12-08 | `RASCUNHO` | 200.00 |
| V5 | A | 2026-11-30 | `CONFIRMADA` | 250.00 |

| Conta a receber | Cliente | Vencimento | Status | Valor |
| --- | --- | --- | --- | ---: |
| R1 | B | 2026-12-20 | `ABERTA` | 400.00 |
| R2 | A | 2026-12-10 | `ABERTA` | 300.00 |
| R3 | A | 2026-12-05 | `PAGA` | 200.00 |
| R4 | A | 2026-12-12 | `CANCELADA` | 999.00 |
| R5 | A | 2026-12-15 | `ABERTA` | 100.00 |
| R6 | B | 2026-12-14 | `ABERTA` | 50.00 |

| Conta a pagar | Vencimento | Status | Valor |
| --- | --- | --- | ---: |
| P1 | 2026-12-18 | `ABERTA` | 800.00 |
| P2 | 2026-12-01 | `ABERTA` | 1200.00 |
| P3 | 2026-12-08 | `PAGA` | 400.00 |
| P4 | 2026-12-12 | `CANCELADA` | 77.00 |

Resultados esperados (sem `clienteId`, `situacao=TODAS`): faturamento **1500.00** (2 vendas, ticket 750.00); a receber a vencer **500.00** (R1 + R5, que vence hoje), vencido **350.00** (R2 + R6), pago **200.00**, em aberto **850.00**; a pagar a vencer **800.00**, vencido **1200.00**, pago **400.00**, em aberto **2000.00**; inadimplência **350.00**, 2 contas, 2 clientes e base **550.00** (R2 + R3 + R6) → taxa **63.64**; ranking: A 1000.00 e B 500.00.

## Critérios de aceite

```gherkin
Cenário: Indicadores batem com a consulta manual
  Dado o conjunto de dados de referência carregado
  Quando o ADMIN envia GET /api/v1/dashboard/comercial-financeiro?de=2026-12-01&ate=2026-12-31&dataReferencia=2026-12-15
  Então faturamento.total é "1500.00" com 2 vendas
  E contasReceber tem aVencer "500.00", vencido "350.00", pago "200.00" e totalEmAberto "850.00"
  E contasPagar tem aVencer "800.00", vencido "1200.00", pago "400.00" e totalEmAberto "2000.00"
  E inadimplencia tem valorVencido "350.00", 2 contas, 2 clientes e taxa "63.64"
  E cada um desses valores é igual ao resultado da consulta SQL de sanidade correspondente

Cenário: Vendas canceladas e rascunhos nunca somam faturamento
  Dado a venda V3 CANCELADA de "300.00", o rascunho V4 de "200.00" e V5 fora do período
  Então o faturamento do período é "1500.00" (sem V3, V4 e V5)
  E V3 continua retornada por GET /api/v1/vendas?status=CANCELADA

Cenário: Contas canceladas não entram
  Dado R4 e P4 CANCELADA
  Então nenhum total de contas a receber, a pagar ou inadimplência as considera

Cenário: Conta que vence na data de referência não está vencida
  Dado R5 com vencimento igual a dataReferencia
  Então R5 compõe aVencer e não compõe vencido nem inadimplência

Cenário: Contas a pagar separadas de contas a receber
  Então contasPagar contém somente valores de contas a pagar e contasReceber somente de contas a receber
  E aVencer e vencido de contasPagar nunca incluem contas a receber

Cenário: Filtro por período
  Quando envio ate=2026-12-12
  Então faturamento é "1500.00" (V1 e V2 já ocorreram)
  E contasReceber tem vencido "300.00" (R2), pago "200.00" (R3) e aVencer "0.00"
  E inadimplencia tem valorVencido "300.00" e taxa "60.00" (base R2 + R3 = "500.00")

Cenário: Filtro por cliente
  Quando envio clienteId do cliente A
  Então faturamento é "1000.00" com 1 venda e principaisClientes contém apenas A
  E contasReceber tem aVencer "100.00" (R5), vencido "300.00" (R2) e pago "200.00" (R3)
  E inadimplencia tem valorVencido "300.00", 1 cliente e taxa "60.00"
  E contasPagar permanece igual ao cenário sem filtro, e contasPagarFiltradasPorCliente é false

Cenário: Filtro por situação
  Quando envio situacao=VENCIDA
  Então contasReceber tem apenas vencido "350.00" e aVencer e pago zerados
  E contasPagar tem apenas vencido "1200.00"
  E faturamento, inadimplencia e principaisClientes não mudam

Cenário: Principais clientes
  Quando envio topClientes=1
  Então recebo somente o cliente A, e empates no faturamento são ordenados pelo nome

Cenário: Sem dados
  Dado uma empresa sem vendas nem contas
  Quando envio a consulta
  Então recebo 200 com todos os valores "0.00", quantidades 0, taxa "0.00" e principaisClientes vazio

Cenário: Parâmetros inválidos
  Quando envio de posterior a ate, um intervalo de 400 dias, situacao "XYZ" ou topClientes 50
  Então recebo 400 com code VALIDATION_ERROR
  E clienteId inexistente retorna 422 com code CUSTOMER_INVALID

Cenário: Estorno de baixa reflete no dashboard
  Dado uma conta a receber PAGA que teve a baixa estornada
  Então ela deixa de compor pago e volta a compor aVencer ou vencido, conforme o vencimento

Cenário: Somente administrador
  Dado que estou autenticado como OPERADOR_COMERCIAL ou OPERADOR_FINANCEIRO
  Quando envio GET /api/v1/dashboard/comercial-financeiro
  Então recebo 403 com code ACCESS_DENIED

Cenário: Sem empresa ativa
  Dado que não existe empresa ativa
  Quando envio a consulta
  Então recebo 422 com code COMPANY_NOT_ACTIVE

Cenário: Dados pessoais não são expostos
  Então o ranking traz apenas id e nome do cliente, sem documento, e-mail ou telefone
```

## Requisitos não funcionais com destaque neste requisito

RNF-096, RNF-033, RNF-025, RNF-053, RNF-BE-05, RNF-BE-15, RNF-BE-16, RNF-BE-23, RNF-BE-26, RNF-BE-47.

## Testes previstos

Implementados na fase de testes (RNF-016). Até lá, os critérios de aceite são verificados manualmente na Swagger UI, comparando com as consultas SQL de sanidade.

- **Unitários:** cálculo de ticket médio e taxa (arredondamento), classificação em `aVencer`/`vencido`/`pago` com `dataReferencia`, efeito de `situacao` nos grupos, validação de filtros.
- **Web (`TestClient` do FastAPI):** matriz de perfis (somente `ADMIN`), formato dos erros, valores como *string*.
- **Integração (Testcontainers com PostgreSQL):** o **conjunto de dados de referência** com todos os resultados esperados, combinações de filtros, comparação automática com as consultas SQL de sanidade e plano de execução usando os índices.

## Pontos de atenção ao revisar código gerado por IA

- Faturamento somando vendas `CANCELADA`/`RASCUNHO`, ou contas canceladas entrando nos totais; filtro por status feito em memória sobre listas completas.
- Uso de campos de data diferentes dos definidos (ex.: `data_pagamento` ou `criado_em`) ou de `<=` no lugar de `<` na comparação com a data de referência; `now()` do servidor em vez de `dataReferencia`/fuso da empresa.
- Contas a pagar misturadas às a receber, ou filtradas por cliente.
- Taxa de inadimplência com base diferente da definida, divisão por zero ou arredondamento com `float`.
- A feature `dashboard` lendo tabelas de outras features com SQL próprio (RNF-BE-05), em vez das portas de consulta; *cache* que serve números defasados.
- Consultas N+1 para o ranking; ausência de índices; intervalo sem limite.
- Exposição de documento, e-mail ou telefone dos clientes no ranking.

## Extensões opcionais (desafios)

1. Comparação com o período anterior (variação percentual de cada indicador).
2. Série histórica mensal de faturamento e inadimplência para gráficos.
3. Indicador de **prazo médio de recebimento** e *aging* da inadimplência (1–30, 31–60, 61+ dias).

# RF-BE-007 — Registro de vendas

> **Branch:** `feat/rf-be-007-vendas`  
> **Funcionalidade:** F07 — Registro de Vendas (F06 na especificação original)  
> **Serviço:** Núcleo (`meunegocio360-core`).  
> **Depende de:** [RF-BE-002](./RF-BE-002.md) (empresa ativa e perfis), [RF-BE-003](./RF-BE-003.md) (clientes) e [RF-BE-005](./RF-BE-005.md) (catálogo de produtos e serviços).  
> **Consumido por:** [RF-FE-007](../frontend/RF-FE-007.md); [RF-BE-008](./RF-BE-008.md) (que gera as contas a receber ao confirmar a venda) e [RF-BE-011](./RF-BE-011.md) (faturamento do dashboard).

## História de usuário

Como **operador comercial**, quero **lançar uma venda com um ou mais itens (produtos e/ou serviços), ver o total calculado automaticamente, confirmá-la e, se necessário, cancelá-la sem perder o histórico**, para **registrar o faturamento e disparar a cobrança ao cliente**.

## Atores e precondições

- **Atores:** `ADMIN` e `OPERADOR_COMERCIAL`.
- **Precondições:** empresa ativa ([RF-BE-002](./RF-BE-002.md)), ao menos um **cliente ativo** e ao menos um **item de catálogo ativo** cadastrados. Sem empresa ativa, a criação retorna `422` `COMPANY_NOT_ACTIVE` (RNF-096).

## Escopo

**Dentro do escopo (obrigatório):**

- Tabelas e API de **venda** e de **itens da venda**: rascunho (criar, editar, excluir), confirmação, cancelamento, consulta e listagem com filtros.
- **Cálculo do total** no servidor (soma de quantidade × preço de cada item).
- **Máquina de estados** `RASCUNHO → CONFIRMADA → CANCELADA` com **auditoria** de quem e quando.
- **Parcelamento** informado na confirmação (número de parcelas e primeiro vencimento), repassado à geração das contas a receber.
- Tabelas e componentes **transversais** introduzidos aqui e reutilizados pelos demais requisitos financeiros: `registro_auditoria` (trilha append-only) e `contador_numeracao` (numeração sequencial por empresa).
- Pontos de extensão: a feature `venda` **registra** as implementações de `VerificadorVinculoCliente` ([RF-BE-003](./RF-BE-003.md), RN-06) e de `VerificadorVinculoItem` ([RF-BE-005](./RF-BE-005.md), RN-09) e **define** a porta `ContasReceberDaVenda` (gerar, cancelar e resumir as contas a receber da venda), implementada por [RF-BE-008](./RF-BE-008.md).

**Fora do escopo:** desconto, frete, impostos e nota fiscal; estoque (baixa de produtos); edição de venda confirmada; devolução parcial; vendedor/comissão; formas de pagamento (a cobrança é tratada em [RF-BE-008](./RF-BE-008.md)); ordens de serviço.

## Dependências introduzidas

Nenhuma biblioteca nova (RNF-015). Os cálculos usam `decimal.Decimal` da biblioteca padrão (nunca `float`, RNF-033).

## Premissas assumidas

Pontos que a especificação original deixa em aberto, resolvidos aqui para que o requisito seja verificável:

- **Rascunho:** pode ser salvo sem itens; só a **confirmação** exige itens (critério de aceite da especificação). Rascunhos podem ser editados e **excluídos** (não geram histórico nem número).
- **Número da venda:** atribuído **na confirmação** (sequencial por empresa, sem lacunas entre vendas confirmadas e canceladas).
- **Preço do item:** inicia com o preço do catálogo e PODE ser ajustado na venda (vira desconto implícito); o valor praticado é guardado na venda e não muda se o catálogo mudar.
- **Datas de negócio** (`dataVenda`, vencimentos) trafegam como `AAAA-MM-DD` (sem hora), interpretadas no fuso horário da empresa ([RF-BE-002](./RF-BE-002.md), RN-05); instantes (`criadoEm`, `confirmadaEm`…) seguem RNF-033 (ISO 8601 UTC).
- **Cancelamento** é permitido somente a partir de `CONFIRMADA`.

## Regras de negócio

| ID | Regra |
| --- | --- |
| RN-01 | Toda venda e todo item de venda pertencem à empresa ativa (`empresa_id`, RNF-096), resolvida no servidor. |
| RN-02 | `clienteId` é obrigatório e DEVE ser um cliente **ativo** da empresa (`422` `CUSTOMER_INVALID`). Cada `itemCatalogoId` DEVE ser um item **ativo** da empresa (`422` `ITEM_INVALID`, com o índice da linha em `errors[]`). A mesma validação é refeita na **confirmação**. |
| RN-03 | Uma venda tem de 0 a 100 itens (linhas). `quantidade` é obrigatória, **maior que zero**, com até 3 casas decimais e no máximo `999999.999` (serviços aceitam horas fracionadas). `precoUnitario` é opcional na entrada (padrão: preço atual do item no catálogo), **maior ou igual a zero**, até 2 casas e no máximo `9999999999.99`. A mesma linha de catálogo PODE aparecer mais de uma vez. |
| RN-04 | **Cálculo (somente no servidor):** `totalItem = quantidade × precoUnitario`, arredondado a 2 casas com `quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)`; `total da venda = Σ totalItem`. O cliente NUNCA envia totais. Exemplo: `2.500 × 89.90 = 224.75`; `1.500 × 0.05 = 0.075 → 0.08`. Se um `totalItem` ou o `total` exceder `9999999999.99`, retorna `422` `SALE_TOTAL_LIMIT_EXCEEDED`. |
| RN-05 | **Snapshot:** ao incluir o item, a venda guarda `codigo`, `nome`, `tipo`, `unidade` e `precoUnitario` do momento. Alterações ou inativação posteriores do catálogo NÃO alteram vendas existentes. |
| RN-06 | **Status e transições:** `RASCUNHO → CONFIRMADA` (confirmação) e `CONFIRMADA → CANCELADA` (cancelamento). Qualquer outra transição, e qualquer edição, exclusão ou confirmação fora do status permitido, retorna `422` `SALE_INVALID_STATUS`. `CANCELADA` é estado final. |
| RN-07 | **Confirmação** exige: ao menos **1 item** (`422` `SALE_WITHOUT_ITEMS`), `total` **maior que zero** (`422` `SALE_TOTAL_ZERO`, pois a conta a receber exige valor positivo) e cliente e itens ainda ativos (RN-02). Em **uma única transação** (RNF-BE-04): atribui o `numero` (RN-09), grava `confirmadaEm` e `confirmadaPor`, registra a auditoria e chama `ContasReceberDaVenda` (RN-08). Se qualquer etapa falhar, nada é gravado. |
| RN-08 | **Contas a receber:** a confirmação gera **ao menos uma** conta a receber ([RF-BE-008](./RF-BE-008.md)). Corpo da confirmação: `parcelas` (1 a 12; padrão 1) e `primeiroVencimento` (padrão `dataVenda`; NÃO pode ser anterior à `dataVenda`). Cada parcela vence no mesmo dia do mês seguinte à anterior (último dia do mês quando o dia não existir). O valor de cada parcela é `total ÷ parcelas` truncado em centavos e a **última parcela absorve a diferença**, de modo que a soma das parcelas é exatamente o total. A porta `ContasReceberDaVenda` é uma lista de implementações registradas, como em [RF-BE-003 (RN-06)](./RF-BE-003.md#regras-de-negócio); [RF-BE-008](./RF-BE-008.md) registra a sua e passa a **exigir** que ao menos uma conta tenha sido gerada (senão a confirmação é desfeita). Antes de [RF-BE-008](./RF-BE-008.md) não há implementação e o critério "gera conta a receber" fica pendente de verificação. |
| RN-09 | **Numeração:** o `numero` é inteiro sequencial **por empresa**, atribuído na confirmação por incremento atômico em `contador_numeracao` (sem leitura-e-soma em memória) e único por empresa. Rascunhos têm `numero` nulo. O número nunca é reutilizado. |
| RN-10 | **Cancelamento:** exige `motivo` (5 a 300 caracteres). Altera o status para `CANCELADA`, grava `canceladaEm`, `canceladaPor` e `motivoCancelamento` e registra auditoria; **não apaga** a venda, os itens nem o histórico. Em seguida cancela, pela porta `ContasReceberDaVenda`, as contas a receber da venda ainda **em aberto** (`ABERTA`/`VENCIDA`). Se existir conta **paga**, o cancelamento é negado: `422` `SALE_HAS_PAID_RECEIVABLES` (o financeiro deve estornar a baixa antes, [RF-BE-008](./RF-BE-008.md)). Tudo na mesma transação. |
| RN-11 | **Faturamento:** somente vendas `CONFIRMADA` compõem o faturamento. Vendas `CANCELADA` e `RASCUNHO` NUNCA o compõem, mas permanecem **consultáveis** na listagem e na consulta por id ([RF-BE-011](./RF-BE-011.md)). |
| RN-12 | **Auditoria:** cada confirmação e cada cancelamento grava um registro **imutável** em `registro_auditoria` (entidade, id, ação, usuário, instante UTC e detalhe curto, como o motivo). O registro NUNCA contém dados pessoais do cliente (RNF-025). A consulta da venda devolve o histórico em ordem cronológica. |
| RN-13 | **Vínculos:** a feature registra `VerificadorVinculoCliente` e `VerificadorVinculoItem`: cliente ou item referenciado por **qualquer venda** (inclusive rascunho, cancelada ou confirmada) NÃO pode ser excluído, apenas inativado (RNF-097; `CUSTOMER_HAS_HISTORY` e `ITEM_HAS_HISTORY`), **sem alterar o código** das features `cliente` e `catalogo`. |
| RN-14 | **Listagem:** `q` procura por **número** (igual) ou **nome do cliente** (contém, sem distinguir maiúsculas e acentos, RNF-BE-26). A atualização, a confirmação e o cancelamento exigem `versao` (RNF-BE-28); confirmações concorrentes da mesma venda resultam em uma só confirmação (a outra recebe `409` `VERSION_CONFLICT` ou `422` `SALE_INVALID_STATUS`). |

## Matriz de autorização

| Operação | `ADMIN` | `OPERADOR_COMERCIAL` | `OPERADOR_FINANCEIRO` |
| --- | :---: | :---: | :---: |
| Listar, consultar, criar, editar e excluir rascunho, confirmar e cancelar | ✔ | ✔ | ✘ (`403`) |

## Contrato da API

Caminhos sob `/api/v1`, autenticados.

| Método e caminho | Descrição |
| --- | --- |
| `GET /vendas` | Listagem paginada. Parâmetros: `q`, `status` (`RASCUNHO`, `CONFIRMADA`, `CANCELADA`, `TODAS`; padrão `TODAS`), `clienteId`, `de` e `ate` (intervalo **inclusivo** de `dataVenda`), `page`, `size`, `sort` (`dataVenda`, `numero`, `total`, `criadoEm`; padrão `dataVenda,desc`). Filtros combinam entre si (E). `de` maior que `ate` retorna `400` `VALIDATION_ERROR`. |
| `POST /vendas` | Cria **rascunho**. `201` com `Location`. |
| `GET /vendas/{id}` | Consulta com itens e histórico de auditoria. `404` `SALE_NOT_FOUND`. |
| `PUT /vendas/{id}` | Edita o rascunho (cliente, data, observação e **substituição completa** dos itens), com `versao`. |
| `DELETE /vendas/{id}` | Exclui **somente rascunho** (`204`). |
| `POST /vendas/{id}/confirmacao` | Confirma. Corpo: `{ "versao": 1, "parcelas": 3, "primeiroVencimento": "2027-01-10" }`. `200` com a venda e o resumo das contas geradas. |
| `POST /vendas/{id}/cancelamento` | Cancela. Corpo: `{ "versao": 2, "motivo": "Cliente desistiu da compra" }`. `200`. |

Objeto de venda (valores como *string*, RNF-033):

```json
{
  "id": "0b6c3f4e-8d21-4a77-9c1e-5a2d7e9f1a30",
  "numero": 128,
  "status": "CONFIRMADA",
  "cliente": { "id": "6c1f0a52-3b7e-4f0e-9a3e-2f7a1d5b8c90", "nome": "Maria da Silva", "documento": "52998224725" },
  "dataVenda": "2026-12-10",
  "observacao": "Entrega na loja",
  "itens": [
    {
      "id": "c5d1b7a2-1f3e-4b6a-8c9d-0e1f2a3b4c5d",
      "itemCatalogoId": "9d3e7c10-5c2a-4a8e-8d1b-3a9f6e2b7c44",
      "codigo": "MSE-01",
      "nome": "Mouse sem fio",
      "tipo": "PRODUTO",
      "unidade": "UN",
      "quantidade": "2.500",
      "precoUnitario": "89.90",
      "total": "224.75"
    }
  ],
  "total": "224.75",
  "confirmadaEm": "2026-12-10T14:30:00Z",
  "confirmadaPor": { "id": "a1b2c3d4-0000-4000-8000-000000000001", "nome": "Carlos Operador" },
  "canceladaEm": null,
  "canceladaPor": null,
  "motivoCancelamento": null,
  "contasReceber": [
    { "id": "e7f8a9b0-1111-4222-8333-444455556666", "parcela": 1, "totalParcelas": 1, "valor": "224.75", "vencimento": "2026-12-10" }
  ],
  "historico": [
    { "acao": "VENDA_CONFIRMADA", "usuario": "Carlos Operador", "ocorridoEm": "2026-12-10T14:30:00Z", "detalhe": null }
  ],
  "criadoEm": "2026-12-10T14:20:00Z",
  "atualizadoEm": "2026-12-10T14:30:00Z",
  "versao": 2
}
```

Entrada (`POST`/`PUT`): `clienteId`, `dataVenda` (padrão: hoje no fuso da empresa), `observacao` (opcional, até 500) e `itens[]` com `itemCatalogoId`, `quantidade` e `precoUnitario` (opcional). `contasReceber` só vem preenchido quando já houver implementação de [RF-BE-008](./RF-BE-008.md) e, para o `OPERADOR_COMERCIAL`, contém apenas o resumo (nunca dados de pagamento).

### Erros (`application/problem+json`)

| Situação | Status | `code` |
| --- | --- | --- |
| Campo inválido (quantidade ≤ 0, preço negativo, mais de 100 itens, `de` > `ate`, parcelas fora de 1–12, vencimento anterior à venda) | `400` | `VALIDATION_ERROR` |
| Sem empresa ativa | `422` | `COMPANY_NOT_ACTIVE` |
| Cliente inexistente ou inativo | `422` | `CUSTOMER_INVALID` |
| Item inexistente ou inativo | `422` | `ITEM_INVALID` |
| Total de item ou da venda acima do limite | `422` | `SALE_TOTAL_LIMIT_EXCEEDED` |
| Confirmar sem itens | `422` | `SALE_WITHOUT_ITEMS` |
| Confirmar com total zero | `422` | `SALE_TOTAL_ZERO` |
| Operação incompatível com o status | `422` | `SALE_INVALID_STATUS` |
| Cancelar venda com conta a receber paga | `422` | `SALE_HAS_PAID_RECEIVABLES` |
| Venda inexistente | `404` | `SALE_NOT_FOUND` |
| `versao` desatualizada | `409` | `VERSION_CONFLICT` |
| Perfil sem permissão | `403` | `ACCESS_DENIED` |

## Modelo de dados

Migrations (nomes ilustrativos; o número segue a sequência real). Tipos do PostgreSQL, conforme as migrations já existentes.

**`venda`:**

| Coluna | Tipo | Restrições |
| --- | --- | --- |
| `id` | `UUID` | PK |
| `empresa_id` | `UUID` | `NOT NULL`, FK para `empresa` |
| `cliente_id` | `UUID` | `NOT NULL`, FK para `cliente`, indexada |
| `numero` | `INTEGER` | `NULL` até a confirmação; `UNIQUE (empresa_id, numero)` (o PostgreSQL aceita vários `NULL`) |
| `status` | `VARCHAR(10)` | `NOT NULL`, `CHECK (status IN ('RASCUNHO','CONFIRMADA','CANCELADA'))` |
| `data_venda` | `DATE` | `NOT NULL` |
| `observacao` | `VARCHAR(500)` | `NULL` |
| `total` | `NUMERIC(12,2)` | `NOT NULL`, padrão `0`, `CHECK (total >= 0)` |
| `confirmada_em`, `confirmada_por` | `TIMESTAMPTZ`, `UUID` | `NULL`; `confirmada_por` FK para `usuario` |
| `cancelada_em`, `cancelada_por`, `motivo_cancelamento` | `TIMESTAMPTZ`, `UUID`, `VARCHAR(300)` | `NULL`; `cancelada_por` FK para `usuario` |
| `criado_em`, `atualizado_em`, `versao` | conforme RNF-BE-22 | `NOT NULL` |

`CHECK` de coerência: `status <> 'RASCUNHO'` exige `numero` e `confirmada_em`; `status = 'CANCELADA'` exige `cancelada_em`, `cancelada_por` e `motivo_cancelamento`. Índices: `(empresa_id, status, data_venda)`, `(empresa_id, cliente_id)` e `(empresa_id, data_venda)`.

**`item_venda`:** `id` (PK), `empresa_id` (FK `NOT NULL`), `venda_id` (FK `NOT NULL`, `ON DELETE CASCADE`: só rascunhos são excluídos), `item_catalogo_id` (FK `NOT NULL`, indexada), `ordem` `SMALLINT`, `codigo` `VARCHAR(40)` `NULL`, `nome` `VARCHAR(150)`, `tipo` `VARCHAR(10)`, `unidade` `VARCHAR(6)`, `quantidade` `NUMERIC(9,3)` com `CHECK (quantidade > 0)`, `preco_unitario` `NUMERIC(12,2)` com `CHECK (preco_unitario >= 0)`, `total` `NUMERIC(12,2)` com `CHECK (total >= 0)` e as colunas padrão (RNF-BE-22).

**`contador_numeracao`:** `empresa_id` (FK), `tipo` `VARCHAR(20)` (ex.: `VENDA`), `ultimo_numero` `INTEGER` `NOT NULL`; PK `(empresa_id, tipo)`. O incremento usa `INSERT … ON CONFLICT … DO UPDATE SET ultimo_numero = contador_numeracao.ultimo_numero + 1 RETURNING ultimo_numero` (atômico).

**`registro_auditoria`** (append-only, reutilizada por [RF-BE-008](./RF-BE-008.md), [RF-BE-009](./RF-BE-009.md) e [RF-BE-010](./RF-BE-010.md)): `id` (PK), `empresa_id` (FK), `entidade` `VARCHAR(30)` (ex.: `VENDA`), `entidade_id` `UUID`, `acao` `VARCHAR(40)`, `usuario_id` (FK para `usuario`), `ocorrido_em` `TIMESTAMPTZ` `NOT NULL`, `detalhe` `VARCHAR(300)` `NULL`. Índice `(empresa_id, entidade, entidade_id, ocorrido_em)`. **Sem** `atualizado_em` e `versao` (exceção justificada ao RNF-BE-22: a tabela nunca é alterada); a aplicação não oferece `UPDATE` nem `DELETE`, e o banco DEVERIA reforçar isso com *trigger* que rejeita ambos.

## Critérios de aceite

```gherkin
Cenário: Rascunho com total calculado
  Dado que estou autenticado como OPERADOR_COMERCIAL, com cliente e itens ativos
  Quando envio POST /api/v1/vendas com 2 itens: quantidade "2.500" a "89.90" e quantidade "1" a "150.00"
  Então recebo 201 com status RASCUNHO, numero nulo, total "374.75" e itens com total "224.75" e "150.00"

Cenário: Arredondamento do total do item
  Quando envio um item com quantidade "1.500" e precoUnitario "0.05"
  Então o total do item é "0.08" e o total da venda é "0.08"

Cenário: Preço padrão vem do catálogo
  Quando envio um item sem precoUnitario
  Então o item usa o preço atual do catálogo e o preço fica gravado na venda

Cenário: Alteração do catálogo não muda venda existente
  Dado uma venda com o item "Mouse sem fio" a "89.90"
  Quando o preço do catálogo passa a "99.90" e o item é inativado
  Então a consulta da venda continua mostrando "89.90" e o nome original

Cenário: Cliente ou item inválido
  Quando envio clienteId de cliente inativo ou itemCatalogoId de item inativo
  Então recebo 422 com code CUSTOMER_INVALID ou ITEM_INVALID e, no item, o índice da linha em errors[]

Cenário: Quantidade ou preço inválidos
  Quando envio quantidade "0", "-1" ou "1.2345", ou precoUnitario "-1.00"
  Então recebo 400 com code VALIDATION_ERROR e o campo da linha correspondente

Cenário: Não é possível confirmar venda sem itens
  Dado um rascunho sem itens
  Quando envio POST /api/v1/vendas/{id}/confirmacao
  Então recebo 422 com code SALE_WITHOUT_ITEMS e a venda continua RASCUNHO

Cenário: Confirmação com total zero
  Dado um rascunho cujos itens somam "0.00"
  Quando confirmo
  Então recebo 422 com code SALE_TOTAL_ZERO

Cenário: Confirmação atribui número e audita
  Dado um rascunho com itens
  Quando confirmo com parcelas 1
  Então recebo 200 com status CONFIRMADA, numero sequencial da empresa, confirmadaEm e confirmadaPor
  E o histórico contém a ação VENDA_CONFIRMADA com o usuário e o instante

Cenário: Numeração sem repetição sob concorrência
  Dado duas confirmações simultâneas de rascunhos diferentes
  Então os números atribuídos são distintos e consecutivos

Cenário: Confirmação gera conta a receber
  Dado a implementação de RF-BE-008 registrada
  Quando confirmo uma venda de "300.00" com 3 parcelas e primeiroVencimento "2027-01-10"
  Então são geradas 3 contas a receber de "100.00" vencendo em 2027-01-10, 2027-02-10 e 2027-03-10
  E uma venda de "100.00" em 3 parcelas gera "33.33", "33.33" e "33.34"
  # Verificável de ponta a ponta após RF-BE-008; até lá, com uma implementação simulada de ContasReceberDaVenda.

Cenário: Falha na geração desfaz a confirmação
  Dado que a geração das contas falha
  Quando confirmo a venda
  Então a venda permanece RASCUNHO, sem número e sem auditoria

Cenário: Venda confirmada é imutável
  Dado uma venda CONFIRMADA
  Quando envio PUT, DELETE ou nova confirmação
  Então recebo 422 com code SALE_INVALID_STATUS

Cenário: Exclusão de rascunho
  Quando envio DELETE de um rascunho
  Então recebo 204 e a venda deixa de existir

Cenário: Cancelamento preserva o histórico
  Dado uma venda CONFIRMADA
  Quando cancelo com motivo "Cliente desistiu da compra"
  Então recebo 200 com status CANCELADA, canceladaEm, canceladaPor e motivoCancelamento
  E a venda e seus itens continuam consultáveis por GET /api/v1/vendas e /vendas/{id}
  E o histórico contém VENDA_CONFIRMADA e VENDA_CANCELADA com usuário e instante

Cenário: Cancelamento sem motivo ou fora do status
  Quando cancelo sem motivo, ou cancelo um rascunho ou uma venda já cancelada
  Então recebo 400 VALIDATION_ERROR (sem motivo) ou 422 SALE_INVALID_STATUS

Cenário: Cancelamento cancela as contas em aberto
  Dado uma venda com 3 contas a receber em aberto
  Quando cancelo a venda
  Então as 3 contas ficam CANCELADA na mesma operação

Cenário: Cancelamento bloqueado por conta paga
  Dado uma venda com uma conta a receber paga
  Quando tento cancelar a venda
  Então recebo 422 com code SALE_HAS_PAID_RECEIVABLES e nada é alterado

Cenário: Venda cancelada não compõe o faturamento
  Dado uma venda CONFIRMADA de "100.00" e outra CANCELADA de "50.00" no mesmo período
  Então o faturamento do período calculado por RF-BE-011 é "100.00"
  E GET /api/v1/vendas?status=CANCELADA retorna a venda cancelada

Cenário: Filtros e busca da listagem
  Quando envio GET /api/v1/vendas?status=CONFIRMADA&clienteId={id}&de=2026-12-01&ate=2026-12-31&q=maria
  Então recebo somente vendas que atendem a todos os filtros, paginadas, com o intervalo inclusivo
  E q=128 encontra a venda de número 128

Cenário: Cliente e item com venda não podem ser excluídos
  Dado um cliente e um item usados em uma venda
  Quando envio DELETE /api/v1/clientes/{id} e DELETE /api/v1/itens-catalogo/{id}
  Então recebo 422 com code CUSTOMER_HAS_HISTORY e ITEM_HAS_HISTORY
  E os cadastros continuam podendo ser inativados

Cenário: Controle de versão
  Dado um rascunho com versao 0
  Quando envio PUT com versao 0 e, em seguida, novamente com versao 0
  Então o primeiro retorna 200 com versao 1 e o segundo 409 com code VERSION_CONFLICT

Cenário: Sem empresa ativa
  Dado que não existe empresa ativa
  Quando tento criar uma venda
  Então recebo 422 com code COMPANY_NOT_ACTIVE

Cenário: Perfil financeiro não acessa vendas
  Dado que estou autenticado como OPERADOR_FINANCEIRO
  Quando envio GET /api/v1/vendas
  Então recebo 403 com code ACCESS_DENIED
```

## Requisitos não funcionais com destaque neste requisito

RNF-096, RNF-097, RNF-033, RNF-025, RNF-054, RNF-BE-04, RNF-BE-05, RNF-BE-15, RNF-BE-16, RNF-BE-22, RNF-BE-23, RNF-BE-26, RNF-BE-28, RNF-BE-47.

## Testes previstos

Implementados na fase de testes (RNF-016). Até lá, os critérios de aceite são verificados manualmente na Swagger UI.

- **Unitários:** cálculo (RN-04, inclusive arredondamento e limites), máquina de estados (RN-06), regras de confirmação e cancelamento, divisão em parcelas e datas de vencimento (incluindo fim de mês e resíduo), com `ContasReceberDaVenda`, `VerificadorVinculo*` e relógio **simulados**.
- **Web (`TestClient` do FastAPI):** matriz de perfis, formato dos erros, serialização de valores como *string*.
- **Integração (Testcontainers com PostgreSQL):** `CHECK`s, unicidade e atomicidade de `numero` sob concorrência, `ON DELETE CASCADE` só em rascunho, atomicidade confirmação + auditoria, bloqueio de exclusão de cliente e item com venda.

## Pontos de atenção ao revisar código gerado por IA

- Total calculado no frontend e aceito do cliente; `float` ou `Decimal` serializado como número JSON; arredondamento no final em vez de por item; `quantize` sem `rounding=ROUND_HALF_UP` explícito (o padrão do módulo `decimal` é `ROUND_HALF_EVEN`).
- Preço do item lido do catálogo a cada consulta (a venda muda quando o catálogo muda) em vez de *snapshot*.
- Cancelamento implementado como `DELETE`/exclusão lógica sem auditoria, ou que apaga itens; auditoria gravada fora da transação.
- `numero` calculado com `MAX(numero)+1` (duplica sob concorrência) em vez de incremento atômico.
- Confirmação que não é atômica com a geração das contas, ou que aceita venda sem itens "e valida depois".
- Faturamento somando vendas `CANCELADA` ou `RASCUNHO`; filtro por status feito em memória.
- `empresa_id` aceito do cliente; `clienteId` ou `itemCatalogoId` de outra empresa aceitos; `sort` livre.
- A feature `venda` lendo tabelas de `cliente`/`catalogo` ou de contas a receber diretamente (RNF-BE-05); alteração do código das features de cliente e catálogo para "enxergar" vendas, em vez dos pontos de extensão.
- Dados pessoais do cliente copiados para `registro_auditoria` ou para logs (RNF-025).

## Extensões opcionais (desafios)

1. Desconto por item e por venda, com limite por perfil.
2. Duplicar uma venda existente como novo rascunho.
3. Baixa automática de estoque dos produtos vendidos (serviço Suprimentos).

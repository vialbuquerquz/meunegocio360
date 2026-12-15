# RF-BE-009 — Contas a pagar

> **Branch:** `feat/rf-be-009-contas-pagar`  
> **Funcionalidade:** F09 — Contas a Pagar (F08 na especificação original)  
> **Serviço:** Núcleo (`meunegocio360-core`).  
> **Depende de:** [RF-BE-002](./RF-BE-002.md) (empresa ativa e perfis), [RF-BE-004](./RF-BE-004.md) (fornecedores) e [RF-BE-008](./RF-BE-008.md) (máquina de estados, `movimento_caixa`, `RegistrarMovimentoCaixa` e `registro_auditoria`, que este requisito **espelha** para as saídas).  
> **Consumido por:** [RF-FE-009](../frontend/RF-FE-009.md); [RF-BE-010](./RF-BE-010.md) (fluxo de caixa) e [RF-BE-011](./RF-BE-011.md) (dashboard).

## História de usuário

Como **operador financeiro**, quero **lançar as contas que preciso pagar (a fornecedores ou avulsas), acompanhar vencimentos e dar baixa quando pagar**, para **não atrasar pagamentos e manter o caixa correto**.

## Atores e precondições

- **Atores:** `ADMIN` e `OPERADOR_FINANCEIRO`.
- **Precondições:** empresa ativa; **fornecedor ativo** cadastrado quando a conta for vinculada a um (o vínculo é opcional). Sem empresa ativa, a criação retorna `422` `COMPANY_NOT_ACTIVE` (RNF-096).

## Escopo

**Dentro do escopo (obrigatório):**

- Tabela e API de **contas a pagar**: listagem filtrada, resumo por situação, lançamento manual, edição, **baixa de pagamento**, **estorno da baixa** e cancelamento, com a **mesma máquina de estados** de [RF-BE-008](./RF-BE-008.md), espelhada para saídas.
- A baixa gera **saída** em `movimento_caixa`; o estorno gera a entrada oposta.
- A feature registra `VerificadorVinculoFornecedor` ([RF-BE-004](./RF-BE-004.md), RN-04): fornecedor com conta a pagar não pode ser excluído, apenas inativado.
- Migration que acrescenta `conta_pagar_id` a `movimento_caixa`.

**Fora do escopo:** compras (serviço Suprimentos; o campo `origem` e o identificador externo reservam a extensão), parcelamento de lançamento manual, baixa parcial, juros e multa, recorrência (contas fixas), anexos e conciliação bancária.

## Dependências introduzidas

Nenhuma biblioteca nova (RNF-015).

## Premissas assumidas

- **`VENCIDA` é derivada**, como em [RF-BE-008](./RF-BE-008.md#premissas-assumidas): o banco guarda `ABERTA`, `PAGA` ou `CANCELADA`; a API devolve `VENCIDA` quando a conta está `ABERTA` com `vencimento` anterior a hoje no fuso da empresa.
- **Como não há compras ainda**, todas as contas a pagar são `MANUAL`. Por isso o cancelamento é sempre permitido em conta em aberto; quando existir a origem `COMPRA`, valerá a regra de [RF-BE-008 (RN-10)](./RF-BE-008.md#regras-de-negócio) (cancelar pela origem).
- **Descrição obrigatória:** como o fornecedor é opcional, a `descricao` identifica o lançamento.

## Regras de negócio

| ID | Regra |
| --- | --- |
| RN-01 | Toda conta a pagar pertence à empresa ativa (`empresa_id`, RNF-096), resolvida no servidor. |
| RN-02 | Campos: `fornecedorId` (opcional; se informado, fornecedor **ativo** da empresa, `422` `SUPPLIER_INVALID`), `descricao` (obrigatória, 3 a 200), `valor` (decimal em *string*, **maior que zero**, até 2 casas, máximo `9999999999.99`) e `vencimento` (data). |
| RN-03 | **Situações efetivas e transições** idênticas às de [RF-BE-008 (RN-03)](./RF-BE-008.md#regras-de-negócio): `ABERTA`, `VENCIDA` (derivada), `PAGA`, `CANCELADA`; `ABERTA/VENCIDA → PAGA`, `PAGA → ABERTA` (estorno) e `ABERTA/VENCIDA → CANCELADA`. Operação incompatível retorna `422` `PAYABLE_INVALID_STATUS`. |
| RN-04 | **Origem:** `MANUAL` nesta fase; a estrutura reserva `COMPRA` para o futuro (identificador externo sem chave estrangeira, RNF-090). |
| RN-05 | **Baixa:** `POST /contas-pagar/{id}/baixa` exige `dataPagamento` (**não futura** no fuso da empresa) e `versao`. Na **mesma transação**: conta `PAGA`, `dataPagamento` gravada, **um** movimento de **saída** (`origem` `CONTA_PAGAR`, valor da conta, data = `dataPagamento`) e auditoria. |
| RN-06 | **Sem lançamento duplicado:** baixa repetida retorna `422` `PAYABLE_INVALID_STATUS` sem novo movimento; baixas simultâneas resultam em um movimento (`409` `VERSION_CONFLICT` na segunda); `UNIQUE (conta_pagar_id, sequencia_baixa)` em `movimento_caixa` é o reforço no banco e sua violação vira `409` `CASH_MOVEMENT_DUPLICATE` (RNF-BE-15). |
| RN-07 | **Estorno da baixa:** `POST /contas-pagar/{id}/estorno` (somente `PAGA`; `motivo` de 5 a 300 e `versao`) cria um movimento de **entrada** que estorna o de saída (`estorna_movimento_id`, data = hoje), reabre a conta, limpa `dataPagamento` e audita. O movimento original não é alterado. |
| RN-08 | **Edição** (`PUT`) só em conta `ABERTA`/`VENCIDA`, com `versao`: PODE alterar `fornecedorId`, `descricao`, `valor` e `vencimento`. |
| RN-09 | **Cancelamento:** `POST /contas-pagar/{id}/cancelamento` (`motivo` de 5 a 300 e `versao`) só em conta `ABERTA`/`VENCIDA`; grava `canceladaEm`, `canceladaPor`, `motivoCancelamento` e auditoria. Contas nunca são excluídas. |
| RN-10 | **Separação dos indicadores:** contas a pagar e a receber são **dados independentes**. Nenhum total de contas a pagar inclui contas a receber, e vice-versa, em listagens, resumos e no dashboard ([RF-BE-011](./RF-BE-011.md)). |
| RN-11 | **Listagem:** `q` procura por descrição ou nome do fornecedor (contém, sem distinguir maiúsculas e acentos, RNF-BE-26). Filtros combinam (E). Ordenação padrão: `vencimento` crescente. |
| RN-12 | **Vínculos:** fornecedor com conta a pagar (em qualquer situação) NÃO pode ser excluído, apenas inativado (`SUPPLIER_HAS_HISTORY`, RNF-097), por `VerificadorVinculoFornecedor`. |
| RN-13 | **Auditoria:** criação, baixa, estorno e cancelamento gravam `registro_auditoria` com usuário e instante UTC, sem dados pessoais (RNF-025). |

## Matriz de autorização

| Operação | `ADMIN` | `OPERADOR_COMERCIAL` | `OPERADOR_FINANCEIRO` |
| --- | :---: | :---: | :---: |
| Listar, consultar, resumir, lançar, editar, baixar, estornar e cancelar | ✔ | ✘ (`403`) | ✔ |

## Contrato da API

Caminhos sob `/api/v1`, autenticados.

| Método e caminho | Descrição |
| --- | --- |
| `GET /contas-pagar` | Listagem paginada. Parâmetros: `q`, `status` (`ABERTA`, `VENCIDA`, `PAGA`, `CANCELADA`, `EM_ABERTO`, `TODAS`; padrão `EM_ABERTO`), `fornecedorId`, `semFornecedor` (`true` filtra as sem fornecedor), `vencimentoDe` e `vencimentoAte` (inclusivos), `page`, `size`, `sort` (`vencimento`, `valor`, `criadoEm`; padrão `vencimento,asc`). |
| `GET /contas-pagar/resumo` | Totais por situação efetiva do conjunto filtrado, **ignorando** `status`, no formato de [RF-BE-008](./RF-BE-008.md#contrato-da-api). |
| `POST /contas-pagar` | Lançamento manual. `201` com `Location`. |
| `GET /contas-pagar/{id}` | Consulta com histórico. `404` `PAYABLE_NOT_FOUND`. |
| `PUT /contas-pagar/{id}` | Edição (RN-08), com `versao`. |
| `POST /contas-pagar/{id}/baixa` | Corpo `{ "dataPagamento": "2026-12-12", "versao": 0 }`. `200`. |
| `POST /contas-pagar/{id}/estorno` | Corpo `{ "motivo": "Pagamento devolvido pelo banco", "versao": 1 }`. `200`. |
| `POST /contas-pagar/{id}/cancelamento` | Corpo `{ "motivo": "Lançamento em duplicidade", "versao": 0 }`. `200`. |

Objeto de conta a pagar:

```json
{
  "id": "f1a2b3c4-2222-4333-8444-555566667777",
  "origem": "MANUAL",
  "fornecedor": { "id": "3b9c8d7e-1a2b-4c3d-9e4f-5a6b7c8d9e0f", "nome": "Distribuidora Alfa Ltda", "documento": "11222333000181" },
  "descricao": "Aluguel de dezembro",
  "valor": "1800.00",
  "vencimento": "2026-12-20",
  "status": "ABERTA",
  "diasEmAtraso": 0,
  "dataPagamento": null,
  "movimentoCaixaId": null,
  "canceladaEm": null,
  "canceladaPor": null,
  "motivoCancelamento": null,
  "historico": [ { "acao": "CONTA_PAGAR_CRIADA", "usuario": "Ana Financeiro", "ocorridoEm": "2026-12-10T14:30:00Z", "detalhe": null } ],
  "criadoEm": "2026-12-10T14:30:00Z",
  "atualizadoEm": "2026-12-10T14:30:00Z",
  "versao": 0
}
```

`fornecedor` é nulo em contas sem fornecedor.

### Erros (`application/problem+json`)

| Situação | Status | `code` |
| --- | --- | --- |
| Campo inválido (valor ≤ 0, vencimento ausente, `dataPagamento` futura, motivo curto) | `400` | `VALIDATION_ERROR` |
| Sem empresa ativa | `422` | `COMPANY_NOT_ACTIVE` |
| Fornecedor inexistente ou inativo | `422` | `SUPPLIER_INVALID` |
| Operação incompatível com a situação | `422` | `PAYABLE_INVALID_STATUS` |
| Movimento de caixa duplicado para a mesma baixa | `409` | `CASH_MOVEMENT_DUPLICATE` |
| Conta inexistente | `404` | `PAYABLE_NOT_FOUND` |
| `versao` desatualizada | `409` | `VERSION_CONFLICT` |
| Perfil sem permissão | `403` | `ACCESS_DENIED` |

## Modelo de dados

Migrations (nomes ilustrativos; o número segue a sequência real), em PostgreSQL.

**`conta_pagar`:** espelha `conta_receber` ([RF-BE-008](./RF-BE-008.md#modelo-de-dados)), com as diferenças:

- `fornecedor_id` `UUID` **`NULL`**, FK para `fornecedor`, indexada (em vez de `cliente_id` e `venda_id`);
- `origem` `VARCHAR(15)` `NOT NULL`, `CHECK (origem IN ('MANUAL'))` (extensível a `COMPRA`) e `origem_externa_id` `UUID` `NULL` sem FK;
- sem `parcela_numero` e `parcela_total` nesta fase;
- as demais colunas, `CHECK`s (`valor > 0`, `status`, coerência de `data_pagamento` e do cancelamento), `sequencia_baixa` e colunas padrão (RNF-BE-22) são as mesmas. Índices `(empresa_id, status, vencimento)` e `(empresa_id, fornecedor_id)`.

**`movimento_caixa`:** a migration deste requisito acrescenta `conta_pagar_id` `UUID` `NULL` (FK para `conta_pagar`) e `UNIQUE (conta_pagar_id, sequencia_baixa)`; amplia o `CHECK` de coerência para que `origem = 'CONTA_PAGAR'` exija `conta_pagar_id` e para que um movimento não referencie conta a receber e conta a pagar ao mesmo tempo. Nenhuma coluna existente é alterada (RNF-BE-20).

## Critérios de aceite

```gherkin
Cenário: Lançamento manual com fornecedor
  Dado que estou autenticado como OPERADOR_FINANCEIRO e existe um fornecedor ativo
  Quando envio POST /api/v1/contas-pagar com fornecedorId, descricao "Aluguel de dezembro", valor "1800.00" e vencimento futuro
  Então recebo 201 com status ABERTA e origem MANUAL

Cenário: Lançamento sem fornecedor
  Quando envio POST sem fornecedorId, com descricao e valor válidos
  Então recebo 201 e fornecedor é nulo

Cenário: Fornecedor inválido ou campos inválidos
  Quando envio fornecedorId de fornecedor inativo
  Então recebo 422 com code SUPPLIER_INVALID
  E valor "0", "10,5" ou descrição vazia retornam 400 com code VALIDATION_ERROR

Cenário: Conta vencida é derivada da data
  Dado uma conta ABERTA com vencimento ontem e outra com vencimento hoje
  Quando envio GET /api/v1/contas-pagar
  Então a primeira é retornada com status VENCIDA e diasEmAtraso 1, e a segunda ABERTA

Cenário: Baixa gera saída no caixa
  Dado uma conta ABERTA de "1800.00"
  Quando envio POST /api/v1/contas-pagar/{id}/baixa com dataPagamento de hoje e a versao atual
  Então recebo 200 com status PAGA
  E existe exatamente 1 movimento de caixa SAIDA de "1800.00", origem CONTA_PAGAR e data igual à dataPagamento
  E o histórico registra a baixa com usuário e instante

Cenário: Baixa repetida ou simultânea não duplica
  Dado uma conta PAGA
  Quando envio novamente a baixa
  Então recebo 422 com code PAYABLE_INVALID_STATUS e nenhum movimento novo
  E duas baixas simultâneas com a mesma versao resultam em 200 e 409 VERSION_CONFLICT, com um único movimento

Cenário: Data de pagamento futura
  Quando envio dataPagamento posterior a hoje
  Então recebo 400 com code VALIDATION_ERROR e nenhuma baixa é feita

Cenário: Estorno da baixa
  Dado uma conta PAGA com seu movimento de saída
  Quando envio POST /api/v1/contas-pagar/{id}/estorno com motivo
  Então a conta volta a ABERTA (ou VENCIDA) sem dataPagamento
  E é criado um movimento ENTRADA que estorna o de saída, sem alterar o original

Cenário: Cancelamento
  Dado uma conta ABERTA
  Quando cancelo com motivo "Lançamento em duplicidade"
  Então recebo 200 com status CANCELADA, canceladaEm e canceladaPor, e ela continua consultável
  E cancelar conta PAGA ou já CANCELADA retorna 422 com code PAYABLE_INVALID_STATUS

Cenário: Edição
  Dado uma conta ABERTA
  Quando altero valor, vencimento e fornecedor com a versao atual
  Então recebo 200; com conta PAGA ou CANCELADA recebo 422 com code PAYABLE_INVALID_STATUS

Cenário: Contas a pagar separadas de contas a receber
  Dado contas a pagar e a receber em aberto e vencidas
  Quando consulto GET /api/v1/contas-pagar/resumo e GET /api/v1/contas-receber/resumo
  Então cada resumo contém somente os valores do seu recurso
  E a soma de a vencer e vencidas de contas a pagar não inclui nenhuma conta a receber

Cenário: Filtros e paginação
  Quando envio GET ?status=TODAS&fornecedorId={id}&vencimentoDe=2026-12-01&vencimentoAte=2026-12-31&q=aluguel
  Então recebo somente contas que atendem a todos os filtros, paginadas, com o intervalo inclusivo
  E ?semFornecedor=true retorna somente contas sem fornecedor

Cenário: Fornecedor com conta não pode ser excluído
  Dado um fornecedor com conta a pagar
  Quando envio DELETE /api/v1/fornecedores/{id}
  Então recebo 422 com code SUPPLIER_HAS_HISTORY

Cenário: Perfil comercial não acessa contas a pagar
  Dado que estou autenticado como OPERADOR_COMERCIAL
  Quando envio GET /api/v1/contas-pagar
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

- **Unitários:** situação efetiva por data e fuso, transições, baixa/estorno/cancelamento, com relógio **simulado**.
- **Web (`TestClient` do FastAPI):** matriz de perfis, formato dos erros, valores como *string*.
- **Integração (Testcontainers com PostgreSQL):** atomicidade baixa + movimento + auditoria, unicidade por `(conta_pagar_id, sequencia_baixa)`, baixas concorrentes, `CHECK`s, migration que acrescenta `conta_pagar_id` sobre dados existentes e bloqueio de exclusão de fornecedor.

## Pontos de atenção ao revisar código gerado por IA

- Cópia da feature de contas a receber com nomes trocados, **duplicando** a lógica de situação efetiva, baixa e estorno em vez de reutilizar o que for comum (sem criar acoplamento entre as features, RNF-BE-05): se houver abstração compartilhada, ela fica em `shared` sem regra de negócio específica.
- Baixa que cria **entrada** em vez de **saída** (sinal trocado) ou usa o `tipo` errado no estorno.
- Mesmos riscos de [RF-BE-008](./RF-BE-008.md#pontos-de-atenção-ao-revisar-código-gerado-por-ia): `VENCIDA` gravada, baixa sem atomicidade, estorno que edita o movimento, `float` para valores, exclusão de contas.
- Totais de contas a pagar e a receber misturados em uma única consulta ou tabela.
- `fornecedorId` de outra empresa aceito; fornecedor inativo aceito; `semFornecedor` ignorado.
- Edição da migration anterior de `movimento_caixa` em vez de criar uma nova (RNF-BE-20).

## Extensões opcionais (desafios)

1. Contas recorrentes (aluguel, assinaturas) geradas por regra mensal.
2. Parcelamento de lançamento manual.
3. Anexo do comprovante de pagamento, com limites de tipo e tamanho.

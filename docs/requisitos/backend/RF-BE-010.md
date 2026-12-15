# RF-BE-010 — Fluxo de caixa

> **Branch:** `feat/rf-be-010-fluxo-caixa`  
> **Funcionalidade:** F10 — Fluxo de Caixa (F09 na especificação original)  
> **Serviço:** Núcleo (`meunegocio360-core`).  
> **Depende de:** [RF-BE-002](./RF-BE-002.md) (empresa ativa e perfis), [RF-BE-008](./RF-BE-008.md) (tabela `movimento_caixa`, `RegistrarMovimentoCaixa` e entradas geradas por baixa) e [RF-BE-009](./RF-BE-009.md) (saídas geradas por baixa).  
> **Consumido por:** [RF-FE-010](../frontend/RF-FE-010.md).

## História de usuário

Como **administrador ou operador financeiro**, quero **ver as entradas e saídas de caixa de um período com o saldo calculado, lançar movimentos avulsos e estornar um lançamento errado sem apagá-lo**, para **saber quanto dinheiro tenho e poder auditar cada centavo**.

## Atores e precondições

- **Atores:** `ADMIN` e `OPERADOR_FINANCEIRO`.
- **Precondições:** empresa ativa. Ao menos um movimento (manual ou originado de [RF-BE-008](./RF-BE-008.md)/[RF-BE-009](./RF-BE-009.md)) para haver o que consolidar; **sem movimentos, a consolidação responde com valores zerados** (não é erro).

## Escopo

**Dentro do escopo (obrigatório):**

- API pública do caixa: **listagem** de movimentos, **lançamento manual**, **estorno** de movimento manual e **consolidação** (`/fluxo-caixa`) com saldo inicial, entradas, saídas e saldo final, por período.
- **Imutabilidade** dos movimentos: nenhum movimento é alterado ou excluído depois de criado; correção apenas por **estorno** (novo lançamento de sinal oposto), preservando a rastreabilidade.
- Série do período agrupada por **dia** ou por **mês**.

**Fora do escopo:** múltiplos caixas ou contas bancárias, conciliação bancária, categorias de despesa/receita, projeção de fluxo futuro (previsto × realizado), transferências entre contas, fechamento de períodos e saldo inicial de implantação (extensão).

## Dependências introduzidas

Nenhuma biblioteca nova (RNF-015). A tabela `movimento_caixa` já existe ([RF-BE-008](./RF-BE-008.md#modelo-de-dados)); esta entrega acrescenta a API e uma migration somente se faltar índice.

## Premissas assumidas

- **Fonte do saldo:** o saldo é **calculado** por soma sobre os movimentos (nunca guardado), o que evita divergência. Em volumes maiores, um *snapshot* periódico é uma extensão.
- **Data do movimento (`dataMovimento`)** é a data **efetiva** do dinheiro (data do pagamento na baixa; informada no lançamento manual) e **não pode ser futura** no fuso da empresa ([RF-BE-002](./RF-BE-002.md), RN-05). Por isso o caixa é sempre "realizado".
- **Estorno entra na data em que é feito** (hoje), nunca na data do movimento original: o passado não é reescrito.
- Entradas e saídas do período **incluem** os lançamentos e seus estornos, para que `saldoFinal = saldoInicial + entradas − saídas` seja sempre verdadeiro; cada linha é identificada como `ESTORNO` para leitura.
- Datas de negócio trafegam como `AAAA-MM-DD`; instantes seguem RNF-033.

## Regras de negócio

| ID | Regra |
| --- | --- |
| RN-01 | Todo movimento pertence à empresa ativa (`empresa_id`, RNF-096), resolvida no servidor. |
| RN-02 | **Saldo na data de referência** `D` = soma dos valores de movimentos `ENTRADA` com `dataMovimento ≤ D` **menos** a soma dos `SAIDA` com `dataMovimento ≤ D`. Pode ser negativo. |
| RN-03 | **Consolidação do período** `[de, ate]` (inclusivo): `saldoInicial` = saldo em `de − 1 dia`; `totalEntradas` e `totalSaidas` = somas dos movimentos com `de ≤ dataMovimento ≤ ate`; `saldoFinal` = saldo em `ate` = `saldoInicial + totalEntradas − totalSaidas`. Movimentos de datas posteriores a `ate` NUNCA entram. Mudar o período recalcula todos os valores. |
| RN-04 | **Imutabilidade:** movimentos NUNCA são editados nem excluídos. A API não oferece `PUT`, `PATCH` nem `DELETE` (resposta `405` `METHOD_NOT_ALLOWED`), a entidade é somente leitura após a criação e o banco DEVERIA rejeitar `UPDATE`/`DELETE` por *trigger*. |
| RN-05 | **Estorno** (`POST /movimentos-caixa/{id}/estorno`, com `motivo` de 5 a 300 caracteres): cria um novo movimento de **tipo oposto**, mesmo valor, `origem` `ESTORNO`, `estornaMovimentoId` = original e `dataMovimento` = hoje, e registra auditoria com o motivo. O original permanece intacto e passa a ser exibido como `estornado`. |
| RN-06 | Um movimento só pode ser estornado **uma vez** (`422` `CASH_MOVEMENT_ALREADY_REVERSED`; `UNIQUE (estorna_movimento_id)` no banco impede a corrida, e a violação vira esse erro, nunca `500`). Um **estorno não pode ser estornado** (`422` `CASH_MOVEMENT_IS_REVERSAL`): para repetir o efeito, lança-se um novo movimento. |
| RN-07 | Movimento originado de **conta a receber ou a pagar** NÃO é estornado por esta API (`422` `CASH_MOVEMENT_LINKED_TO_ACCOUNT`): o estorno é feito na conta ([RF-BE-008 (RN-08)](./RF-BE-008.md#regras-de-negócio) e [RF-BE-009 (RN-07)](./RF-BE-009.md#regras-de-negócio)), que também reabre a conta. Só movimentos `MANUAL` são estornáveis aqui. |
| RN-08 | **Lançamento manual:** `tipo` (`ENTRADA`/`SAIDA`), `valor` (decimal em *string*, **maior que zero**, até 2 casas, máximo `9999999999.99`), `dataMovimento` (não futura; padrão hoje) e `descricao` (3 a 200). `origem` = `MANUAL`. Não há campo de empresa nem de situação. |
| RN-09 | **Listagem:** filtros `de`/`ate` (inclusivos), `tipo`, `origem` e `q` (descrição, sem distinguir maiúsculas e acentos, RNF-BE-26), combinados (E), paginados (RNF-054). Cada item informa `estornado` (booleano) e, se for estorno, o `estornaMovimentoId`. Ordenação padrão: `dataMovimento` e `criadoEm` decrescentes. |
| RN-10 | **Série:** `agrupamento` `DIA` ou `MES` (padrão `DIA`). Cada bucket traz entradas, saídas, `saldoDoPeriodo` e `saldoAcumulado` (saldo ao final do bucket). Buckets sem movimento aparecem zerados. Em `MES`, o primeiro e o último bucket são **recortados** ao intervalo pedido. Limites: `DIA` até 366 dias; `MES` até 60 meses; acima disso, `400` `VALIDATION_ERROR`. |
| RN-11 | **Auditoria:** lançamento manual e estorno gravam `registro_auditoria` com usuário e instante UTC. O movimento guarda `criado_por` e `criado_em`. Nenhum dado pessoal em descrições ou logs (RNF-025). |
| RN-12 | **Valores** sempre em *string* decimal (RNF-033); somas feitas no banco com `NUMERIC`/`Decimal`, nunca em `float`. Padrões do período: `de` = primeiro dia do mês corrente e `ate` = hoje. `de` maior que `ate` retorna `400` `VALIDATION_ERROR`. |

## Matriz de autorização

| Operação | `ADMIN` | `OPERADOR_COMERCIAL` | `OPERADOR_FINANCEIRO` |
| --- | :---: | :---: | :---: |
| Consultar fluxo e movimentos, lançar movimento manual e estornar movimento manual | ✔ | ✘ (`403`) | ✔ |

## Contrato da API

Caminhos sob `/api/v1`, autenticados.

| Método e caminho | Descrição |
| --- | --- |
| `GET /fluxo-caixa` | Consolidação do período. Parâmetros: `de`, `ate`, `agrupamento` (`DIA`, `MES`). |
| `GET /movimentos-caixa` | Listagem paginada: `q`, `de`, `ate`, `tipo`, `origem` (`MANUAL`, `CONTA_RECEBER`, `CONTA_PAGAR`, `ESTORNO`), `page`, `size`, `sort` (`dataMovimento`, `criadoEm`, `valor`). |
| `POST /movimentos-caixa` | Lançamento manual. `201` com `Location`. |
| `GET /movimentos-caixa/{id}` | Consulta com histórico de auditoria. `404` `CASH_MOVEMENT_NOT_FOUND`. |
| `POST /movimentos-caixa/{id}/estorno` | Corpo `{ "motivo": "Lançamento com valor errado" }`. `201` com o **novo** movimento de estorno. |

Resposta de `GET /fluxo-caixa?de=2026-12-01&ate=2026-12-31&agrupamento=MES`:

```json
{
  "de": "2026-12-01",
  "ate": "2026-12-31",
  "agrupamento": "MES",
  "saldoInicial": "1500.00",
  "totalEntradas": "2250.00",
  "totalSaidas": "1800.00",
  "saldoFinal": "1950.00",
  "quantidadeMovimentos": 7,
  "periodos": [
    { "periodo": "2026-12", "entradas": "2250.00", "saidas": "1800.00", "saldoDoPeriodo": "450.00", "saldoAcumulado": "1950.00" }
  ]
}
```

Objeto de movimento:

```json
{
  "id": "a0b1c2d3-3333-4444-8555-666677778888",
  "tipo": "ENTRADA",
  "valor": "250.00",
  "dataMovimento": "2026-12-12",
  "descricao": "Serviço avulso",
  "origem": "CONTA_RECEBER",
  "contaReceberId": "e7f8a9b0-1111-4222-8333-444455556666",
  "contaPagarId": null,
  "estornaMovimentoId": null,
  "estornado": false,
  "criadoPor": { "id": "a1b2c3d4-0000-4000-8000-000000000001", "nome": "Ana Financeiro" },
  "criadoEm": "2026-12-12T13:05:00Z"
}
```

### Erros (`application/problem+json`)

| Situação | Status | `code` |
| --- | --- | --- |
| Campo inválido (valor ≤ 0, data futura, `de` > `ate`, período acima do limite, motivo curto) | `400` | `VALIDATION_ERROR` |
| Sem empresa ativa | `422` | `COMPANY_NOT_ACTIVE` |
| Movimento já estornado | `422` | `CASH_MOVEMENT_ALREADY_REVERSED` |
| Tentativa de estornar um estorno | `422` | `CASH_MOVEMENT_IS_REVERSAL` |
| Movimento originado de conta (estornar pela conta) | `422` | `CASH_MOVEMENT_LINKED_TO_ACCOUNT` |
| Movimento inexistente | `404` | `CASH_MOVEMENT_NOT_FOUND` |
| `PUT`, `PATCH` ou `DELETE` em movimento | `405` | `METHOD_NOT_ALLOWED` |
| Perfil sem permissão | `403` | `ACCESS_DENIED` |

## Modelo de dados

Usa `movimento_caixa` ([RF-BE-008](./RF-BE-008.md#modelo-de-dados) e [RF-BE-009](./RF-BE-009.md#modelo-de-dados)) e `registro_auditoria` ([RF-BE-007](./RF-BE-007.md#modelo-de-dados)). Esta entrega NÃO altera colunas; só acrescenta, se faltar, o índice `(empresa_id, origem, data_movimento)` para a listagem filtrada, e o *trigger* que rejeita `UPDATE` e `DELETE` em `movimento_caixa` (DEVERIA).

As somas do saldo e da série usam `SUM(CASE WHEN tipo = 'ENTRADA' THEN valor ELSE -valor END)` com `data_movimento` no intervalo, apoiadas pelo índice `(empresa_id, data_movimento)`.

## Critérios de aceite

Cenário-base dos exemplos: empresa sem movimentos; hoje é 2026-12-12; movimentos manuais lançados com as datas indicadas: entrada "1000.00" em 01/12, saída "300.00" em 05/12, entrada "500.00" em 10/12 e saída "200.00" em 12/12.

```gherkin
Cenário: Saldo é entradas menos saídas até a data de referência
  Quando envio GET /api/v1/fluxo-caixa?de=2026-12-01&ate=2026-12-12
  Então saldoInicial é "0.00", totalEntradas "1500.00", totalSaidas "500.00" e saldoFinal "1000.00"

Cenário: Filtro por período recalcula o saldo do intervalo
  Quando envio GET /api/v1/fluxo-caixa?de=2026-12-05&ate=2026-12-10
  Então saldoInicial é "1000.00" (saldo até 04/12), totalEntradas "500.00", totalSaidas "300.00" e saldoFinal "1200.00"
  E saldoFinal é igual ao saldo de GET ?de=2026-12-01&ate=2026-12-10
  E movimentos de 12/12 não entram

Cenário: Intervalo sem movimentos
  Quando envio GET /api/v1/fluxo-caixa?de=2026-12-06&ate=2026-12-09
  Então totalEntradas e totalSaidas são "0.00" e saldoInicial é igual a saldoFinal ("700.00")

Cenário: Sem nenhum movimento na empresa
  Dado uma empresa sem movimentos
  Quando envio GET /api/v1/fluxo-caixa
  Então recebo 200 com todos os valores "0.00" e quantidadeMovimentos 0, sem erro

Cenário: Saldo negativo
  Dado apenas uma saída de "100.00"
  Então saldoFinal é "-100.00"

Cenário: Série por dia e por mês
  Quando envio GET /api/v1/fluxo-caixa?de=2026-12-05&ate=2026-12-07&agrupamento=DIA
  Então recebo 3 períodos (inclusive os sem movimento, zerados) com saldoAcumulado coerente com saldoFinal
  E agrupamento=MES com um intervalo atravessando dois meses recorta o primeiro e o último mês ao intervalo

Cenário: Período inválido ou acima do limite
  Quando envio de posterior a ate, ou agrupamento DIA com mais de 366 dias, ou MES com mais de 60 meses
  Então recebo 400 com code VALIDATION_ERROR

Cenário: Baixas aparecem no fluxo
  Dado a baixa de uma conta a receber de "250.00" e de uma conta a pagar de "100.00" em 12/12
  Quando consulto GET /api/v1/movimentos-caixa?origem=CONTA_RECEBER e ?origem=CONTA_PAGAR
  Então vejo uma ENTRADA de "250.00" e uma SAIDA de "100.00", ligadas às respectivas contas
  E o saldo do dia reflete as duas

Cenário: Lançamento manual
  Quando envio POST /api/v1/movimentos-caixa com tipo ENTRADA, valor "80.00", dataMovimento de hoje e descricao "Venda no balcão"
  Então recebo 201 com origem MANUAL e o movimento entra no saldo

Cenário: Lançamento manual inválido
  Quando envio valor "0", valor "-5.00", valor "10,5", data futura ou descrição vazia
  Então recebo 400 com code VALIDATION_ERROR e o campo correspondente

Cenário: Movimento nunca é editado nem excluído
  Dado um movimento existente
  Quando envio PUT, PATCH ou DELETE em /api/v1/movimentos-caixa/{id}
  Então recebo 405 com code METHOD_NOT_ALLOWED e o movimento permanece idêntico
  E uma tentativa de UPDATE ou DELETE direto no banco é rejeitada pelo trigger (quando implementado)

Cenário: Estorno de movimento manual
  Dado o movimento manual de saída de "300.00"
  Quando envio POST /api/v1/movimentos-caixa/{id}/estorno com motivo "Lançamento com valor errado"
  Então recebo 201 com um novo movimento ENTRADA de "300.00", origem ESTORNO, estornaMovimentoId do original e data de hoje
  E o original continua igual e passa a vir com estornado true
  E o saldo de hoje volta a considerar o valor estornado, e o saldo de datas anteriores não muda
  E o histórico registra o estorno com usuário, instante e motivo

Cenário: Estorno duplicado ou de estorno
  Dado um movimento já estornado
  Quando envio o estorno novamente
  Então recebo 422 com code CASH_MOVEMENT_ALREADY_REVERSED
  E estornar o movimento de estorno retorna 422 com code CASH_MOVEMENT_IS_REVERSAL
  E dois estornos simultâneos do mesmo movimento resultam em um único estorno

Cenário: Movimento de conta não é estornado direto
  Dado um movimento com origem CONTA_RECEBER
  Quando envio POST /api/v1/movimentos-caixa/{id}/estorno
  Então recebo 422 com code CASH_MOVEMENT_LINKED_TO_ACCOUNT
  E o estorno pela conta (POST /contas-receber/{id}/estorno) cria o movimento oposto e reabre a conta

Cenário: Listagem com filtros e paginação
  Quando envio GET /api/v1/movimentos-caixa?de=2026-12-05&ate=2026-12-10&tipo=SAIDA&q=balcao
  Então recebo somente movimentos que atendem a todos os filtros, paginados, com intervalo inclusivo e busca sem acentos

Cenário: Sem empresa ativa
  Dado que não existe empresa ativa
  Quando tento lançar um movimento
  Então recebo 422 com code COMPANY_NOT_ACTIVE

Cenário: Perfil comercial não acessa o caixa
  Dado que estou autenticado como OPERADOR_COMERCIAL
  Quando envio GET /api/v1/fluxo-caixa
  Então recebo 403 com code ACCESS_DENIED
```

## Requisitos não funcionais com destaque neste requisito

RNF-096, RNF-033, RNF-025, RNF-053, RNF-054, RNF-BE-04, RNF-BE-05, RNF-BE-15, RNF-BE-16, RNF-BE-23, RNF-BE-47.

## Testes previstos

Implementados na fase de testes (RNF-016). Até lá, os critérios de aceite são verificados manualmente na Swagger UI e, para o saldo, comparando com `SUM` no banco.

- **Unitários:** cálculo do saldo e da consolidação (RN-02 e RN-03), recorte dos buckets por mês, regras de estorno (RN-05 a RN-07) com relógio **simulado**.
- **Web (`TestClient` do FastAPI):** matriz de perfis, `405` para métodos de escrita não previstos, formato dos erros, valores como *string*.
- **Integração (Testcontainers com PostgreSQL):** somas no banco com `NUMERIC`, `UNIQUE (estorna_movimento_id)` sob concorrência, *trigger* de imutabilidade, fuso da empresa nas datas e desempenho com volume (RNF-053).

## Pontos de atenção ao revisar código gerado por IA

- Endpoints `PUT`/`DELETE` de movimento, "estornar" implementado como alteração ou exclusão do original, ou estorno que altera `dataMovimento` do passado.
- Saldo guardado em coluna ou acumulado em memória (diverge), ou calculado só com o intervalo (ignorando o saldo inicial); `de`/`ate` exclusivos em vez de inclusivos; fuso do servidor em vez do da empresa.
- Soma em `float`; valores de entrada e saída armazenados com sinal em vez de `valor > 0` + `tipo`.
- Estorno de movimento de conta sem reabrir a conta (inconsistência entre caixa e contas), ou estorno da conta que não cria o movimento oposto.
- Estorno duplicado por corrida (sem a restrição única) ou convertido em `500`.
- Paginação ausente na listagem; série em `DIA` sem limite de período.
- Dados pessoais (nome de cliente ou fornecedor) copiados para a descrição do movimento.

## Extensões opcionais (desafios)

1. Fluxo **previsto × realizado**, projetando contas a pagar e a receber em aberto.
2. Saldo inicial de implantação e fechamento mensal (bloqueio de lançamentos em períodos fechados).
3. Exportação do extrato do período em CSV.

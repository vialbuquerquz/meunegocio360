# RF-FE-010 — Fluxo de caixa

> **Branch:** `feat/rf-fe-010-fluxo-caixa`  
> **Funcionalidade:** F10 — Fluxo de Caixa (F09 na especificação original)  
> **Dependências:** [RF-FE-002](./RF-FE-002.md) (layout e guardas), [RF-FE-003](./RF-FE-003.md) (`ListToolbar`, `Paginacao`, `useUrlFilters`), [RF-FE-005](./RF-FE-005.md) (campo de moeda), [RF-FE-006](./RF-FE-006.md) (menu), [RF-FE-008](./RF-FE-008.md) e [RF-FE-009](./RF-FE-009.md) (contas de origem dos movimentos) e [RF-BE-010](../backend/RF-BE-010.md) (contrato de `/api/v1/fluxo-caixa` e `/api/v1/movimentos-caixa`).  
> **Consumido por:** [RF-FE-011](./RF-FE-011.md) (link do dashboard).

## História de usuário

Como **administrador ou operador financeiro**, quero **ver as entradas, as saídas e o saldo do caixa em qualquer período, lançar movimentos avulsos e estornar um lançamento errado sem apagá-lo**, para **saber quanto dinheiro tenho e poder rastrear cada lançamento**.

## Escopo

**Dentro do escopo (obrigatório):**

- Tela **Fluxo de caixa** com filtro de **período**, cartões de **saldo inicial, entradas, saídas e saldo final**, **série por dia ou por mês** (tabela) e **lista paginada de movimentos** com filtros.
- **Lançamento manual** de movimento (modal) e **estorno** de movimento manual (modal com motivo).
- Indicação clara da **origem** de cada movimento (manual, conta a receber, conta a pagar, estorno) e do estado "estornado".
- Item **Fluxo de caixa** no grupo **Financeiro** do menu, para `ADMIN` e `OPERADOR_FINANCEIRO`.

**Fora do escopo:** gráficos (a série é tabular; gráfico é extensão), projeção de fluxo futuro, múltiplas contas bancárias, conciliação, categorias, exportação e edição ou exclusão de movimentos (**não existem**: a correção é o estorno).

## Dependências introduzidas

Nenhuma biblioteca nova (RNF-015). Sem biblioteca de gráficos: a série do período é exibida em tabela acessível. Usa a formatação monetária e de datas de `shared/lib` e o campo de moeda de [RF-FE-005](./RF-FE-005.md).

## Telas e rotas

Protegida por `RequireAuth`, `RequireEmpresa` e `RequireRole` (`ADMIN`, `OPERADOR_FINANCEIRO`). Um `OPERADOR_COMERCIAL` que abra a URL vê "Acesso negado".

| Rota | Descrição |
| --- | --- |
| `/fluxo-caixa` | Tela única. Filtros e página na URL: `?de=&ate=&agrupamento=&tipo=&origem=&q=&page=`. |

### Filtros

| Controle | Regras |
| --- | --- |
| **De** e **Até** (`input type="date"`) | Padrão: primeiro dia do mês corrente e hoje. `De` não pode ser posterior a `Até`; `Até` não pode ser futura (o caixa é realizado). Mensagem: "A data inicial não pode ser posterior à data final." |
| **Atalhos de período** (botões) | "Este mês", "Mês anterior" e "Últimos 30 dias", que preenchem as duas datas (a seleção ativa usa `aria-pressed`). |
| **Agrupar por** (`select`) | Dia (padrão) ou Mês. Dia aceita até 366 dias; Mês, até 60 meses; acima disso, aviso "Reduza o período ou agrupe por mês." antes de chamar a API. |
| **Tipo**, **Origem** e **Busca** | Tipo (Todos, Entradas, Saídas); Origem (Todas, Manual, Conta a receber, Conta a pagar, Estorno); busca ("Buscar por descrição") com *debounce* de 400 ms, que afetam **somente a lista de movimentos**, não os cartões nem a série. |

Os filtros de período e agrupamento só são aplicados ao **Aplicar** ou a cada atalho (evita chamadas a cada tecla); os demais seguem RNF-FE-27.

### Cartões de saldo

Quatro cartões (`<dl>` ou região com títulos) a partir de `GET /fluxo-caixa`: **Saldo inicial** (em `de − 1 dia`), **Entradas**, **Saídas** e **Saldo final**. O saldo final é o destaque. Saldo negativo é exibido com sinal e texto ("−R$ 100,00 · Saldo negativo"), nunca só por cor (RNF-060). Uma nota fixa explica: "Entradas e saídas incluem estornos."

### Série do período

Tabela com legenda ("Movimentação por dia/mês"): período, entradas, saídas, saldo do período e saldo acumulado. Períodos sem movimento aparecem zerados. Em 360 px, a tabela rola dentro do próprio contêiner (sem rolagem horizontal da página).

### Lista de movimentos

Tabela paginada: data, descrição, origem (selo de texto), tipo ("Entrada"/"Saída", com sinal no valor), valor, lançado por e ações. Estados (RNF-062): carregamento, **vazio sem movimentos na empresa** ("Nenhum movimento no caixa. Dê baixa em uma conta ou lance um movimento."), **vazio no período** ("Nenhum movimento no período selecionado.", com **Limpar filtros**), erro com **Tentar novamente** e sucesso.

- Movimento **estornado**: selo "Estornado" e texto "Estornado em {data}".
- Movimento de **estorno**: selo "Estorno" e texto "Estorno de: {descrição do original}".
- Movimento de **conta**: origem "Conta a receber"/"Conta a pagar", com link para `/contas-receber/:id` ou `/contas-pagar/:id` (via `contaReceberId`/`contaPagarId`).
- **Estornar** aparece **somente** para movimento manual ainda não estornado e que não seja estorno. Para movimentos de conta, o texto "Estorne pela conta" substitui o botão. **Não há** botões de editar nem de excluir, e uma nota ("Movimentos não podem ser editados ou excluídos; para corrigir, faça um estorno.") deixa isso explícito.

## Modais

**Novo movimento:**

| Campo | Controle | Regras | Mensagens |
| --- | --- | --- | --- |
| Tipo | Grupo de opções (`radio`): Entrada / Saída | Obrigatório | "Selecione o tipo." |
| Valor (R$) | Campo de moeda | Obrigatório; **maior que zero**; até 2 casas | "Informe o valor." / "O valor deve ser maior que zero." |
| Data | `input type="date"` | Obrigatória; padrão hoje; **não futura** | "Informe uma data que não seja futura." |
| Descrição | `input type="text"` | Obrigatória; 3 a 200 | "Informe a descrição." |

**Estornar movimento:** resume tipo, valor, data e descrição, com o texto "Será criado um movimento de sentido oposto, em {hoje}. O lançamento original será mantido." e o campo **Motivo** obrigatório (5 a 300, com contador). Botão com estado de carregamento (RNF-FE-25).

Valores enviados como decimais em *string* (RNF-FE-28); o frontend não calcula saldos, usa os devolvidos pela API.

## Comportamentos e mensagens

| Situação (resposta da API) | Comportamento na interface |
| --- | --- |
| Lançamento `201` | "Movimento lançado." Atualiza cartões, série e lista. |
| Estorno `201` | "Movimento estornado. Foi lançado um movimento de sentido oposto." Atualiza cartões, série e lista. |
| `400` `VALIDATION_ERROR` | Itens de `errors[]` ligados aos campos (data futura, valor, período); foco no primeiro inválido. |
| `422` `CASH_MOVEMENT_ALREADY_REVERSED` | Alerta no modal: "Este movimento já foi estornado." e atualização da lista. |
| `422` `CASH_MOVEMENT_IS_REVERSAL` | Alerta: "Um estorno não pode ser estornado. Se precisar, lance um novo movimento." |
| `422` `CASH_MOVEMENT_LINKED_TO_ACCOUNT` | Alerta: "Este movimento veio de uma conta. Estorne o pagamento pela própria conta." com link para a conta. |
| `404` `CASH_MOVEMENT_NOT_FOUND` | "Este movimento não existe mais." e atualização da lista. |
| `422` `COMPANY_NOT_ACTIVE` | Alerta para cadastrar ou ativar a empresa, com link para `/empresa`. |
| `403`, falha de rede, `5xx` | Como em [RF-FE-003](./RF-FE-003.md#comportamentos-e-mensagens); nada digitado é perdido. Os cartões, a série e a lista têm **erro e nova tentativa independentes**. |

## Critérios de aceite

```gherkin
Cenário: Menu e acesso por perfil
  Dado um ADMIN ou OPERADOR_FINANCEIRO
  Então o menu exibe "Fluxo de caixa" no grupo "Financeiro"
  E um OPERADOR_COMERCIAL não vê o item e, ao abrir "/fluxo-caixa" pela URL, vê "Acesso negado"

Cenário: Período padrão
  Quando abro "/fluxo-caixa" em 12/12/2026
  Então os filtros mostram De "01/12/2026" e Até "12/12/2026" e a URL é atualizada com o período

Cenário: Cartões e saldo
  Dado movimentos: entrada de "1.000,00" em 01/12, saída de "300,00" em 05/12, entrada de "500,00" em 10/12 e saída de "200,00" em 12/12
  Quando o período é 01/12 a 12/12
  Então vejo Saldo inicial "R$ 0,00", Entradas "R$ 1.500,00", Saídas "R$ 500,00" e Saldo final "R$ 1.000,00"

Cenário: Filtro por período recalcula o saldo do intervalo
  Quando altero o período para 05/12 a 10/12 e aplico
  Então vejo Saldo inicial "R$ 1.000,00", Entradas "R$ 500,00", Saídas "R$ 300,00" e Saldo final "R$ 1.200,00"
  E a lista de movimentos mostra apenas os movimentos desse intervalo
  E a URL contém "de=2026-12-05" e "ate=2026-12-10", e ao recarregar os valores se mantêm

Cenário: Atalhos de período
  Quando escolho "Mês anterior"
  Então as datas são preenchidas com o primeiro e o último dia do mês anterior e os valores são recalculados

Cenário: Período inválido
  Quando informo De posterior a Até, Até no futuro ou Dia com mais de 366 dias
  Então vejo a mensagem no campo e nenhuma requisição é enviada

Cenário: Saldo negativo sem depender de cor
  Dado um saldo final negativo
  Então o cartão mostra o sinal "−" e o texto "Saldo negativo"

Cenário: Série por dia e por mês
  Quando agrupo por Dia e depois por Mês
  Então a tabela mostra entradas, saídas, saldo do período e saldo acumulado, inclusive períodos zerados
  E o último saldo acumulado é igual ao Saldo final

Cenário: Sem nenhum movimento
  Dado uma empresa sem movimentos
  Quando abro "/fluxo-caixa"
  Então vejo os cartões com "R$ 0,00" e "Nenhum movimento no caixa. Dê baixa em uma conta ou lance um movimento."

Cenário: Origem dos movimentos
  Dado a baixa de uma conta a receber e de uma conta a pagar
  Então a lista mostra os movimentos com origem "Conta a receber" (Entrada) e "Conta a pagar" (Saída), com link para a respectiva conta
  E esses movimentos exibem "Estorne pela conta" no lugar do botão "Estornar"

Cenário: Lançamento manual
  Quando clico em "Novo movimento", escolho Entrada, valor "80,00", data de hoje e descrição "Venda no balcão" e salvo
  Então o valor é enviado como "80.00" e vejo "Movimento lançado."
  E os cartões, a série e a lista são atualizados

Cenário: Validações do lançamento
  Quando informo valor "0", data futura ou descrição vazia
  Então vejo as mensagens nos campos e nenhuma requisição é enviada

Cenário: Movimentos não são editáveis nem excluíveis
  Então nenhuma linha oferece "Editar" ou "Excluir" e a nota sobre estorno é exibida

Cenário: Estorno de movimento manual
  Dado o movimento manual de saída "300,00"
  Quando clico em "Estornar", informo o motivo e confirmo
  Então vejo "Movimento estornado. Foi lançado um movimento de sentido oposto."
  E o original aparece com "Estornado" e surge uma nova linha "Estorno" de entrada de "R$ 300,00"
  E o saldo é atualizado

Cenário: Estorno duplicado ou de estorno
  Dado que a API responde 422 com code CASH_MOVEMENT_ALREADY_REVERSED
  Quando confirmo o estorno
  Então vejo "Este movimento já foi estornado." e a lista é atualizada
  E a linha de estorno não oferece o botão "Estornar"

Cenário: Envio duplicado
  Quando clico duas vezes em "Salvar" ou em "Confirmar estorno"
  Então somente uma requisição é enviada e o botão exibe o estado de carregamento

Cenário: Filtros da lista
  Quando filtro por tipo "Saídas", origem "Conta a pagar" e busco "aluguel"
  Então somente a lista é filtrada, os cartões e a série permanecem do período, e a URL reflete os filtros

Cenário: Acessibilidade e responsividade
  Então todos os campos têm rótulo, os erros são anunciados, o foco vai ao primeiro campo inválido e as tabelas têm legenda e cabeçalhos associados
  E a tela funciona por teclado (filtros, modais) e em 360 px sem rolagem horizontal da página
```

## Requisitos não funcionais com destaque neste requisito

RNF-FE-01, RNF-FE-03, RNF-FE-04, RNF-FE-16, RNF-FE-20 a RNF-FE-23, RNF-FE-25, RNF-FE-27 a RNF-FE-29, RNF-033, RNF-060, RNF-061, RNF-062, RNF-097.

## Testes previstos

Implementados na fase de testes (RNF-016). Até lá, os critérios de aceite são verificados manualmente no navegador, contra o backend local.

- **Unitários:** *schema* Zod do movimento, atalhos de período (limites de mês e fim de ano), validação de período e agrupamento, formatação de saldo negativo.
- **Componente/integração (Vitest + RTL + MSW):** cartões e série para vários períodos, estados independentes de erro, lista (filtros, origem, estornado, estorno), modais de lançamento e estorno (`CASH_MOVEMENT_ALREADY_REVERSED`, `CASH_MOVEMENT_IS_REVERSAL` e `CASH_MOVEMENT_LINKED_TO_ACCOUNT` simulados) e acesso por perfil.
- **Acessibilidade:** `vitest-axe` na tela e nos modais.

## Pontos de atenção ao revisar código gerado por IA

- Saldo, saldo inicial ou acumulado **calculados no navegador** somando a página atual da lista (incorreto: a API devolve os valores corretos para o período inteiro).
- Botões de editar ou excluir movimento; "estorno" que apaga ou altera a linha original; estorno de movimento de conta pela tela do caixa.
- Período fora da URL; datas convertidas com `Date`/UTC que deslocam o dia; `Até` futuro aceito.
- Filtros de tipo, origem e busca aplicados também aos cartões (saldo "errado" para o período) ou lista inteira filtrada no navegador.
- Saldo negativo só em vermelho; selos de origem e de estorno só por cor.
- Biblioteca de gráficos instalada sem necessidade (RNF-015).
- Valores como `Number`/`float`; mensagens técnicas ao usuário; decisão pelo texto em vez do `code`.

## Extensões opcionais (desafios)

1. Gráfico acessível (com tabela alternativa) da evolução do saldo.
2. Exportação do extrato do período em CSV.
3. Fluxo previsto × realizado, projetando as contas em aberto.

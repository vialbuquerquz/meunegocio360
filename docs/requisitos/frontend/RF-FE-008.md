# RF-FE-008 — Contas a receber

> **Branch:** `feat/rf-fe-008-contas-receber`  
> **Funcionalidade:** F08 — Contas a Receber (F07 na especificação original)  
> **Dependências:** [RF-FE-002](./RF-FE-002.md) (layout e guardas), [RF-FE-003](./RF-FE-003.md) (`ClienteSelect`, componentes de listagem), [RF-FE-005](./RF-FE-005.md) (campo de moeda), [RF-FE-006](./RF-FE-006.md) (menu), [RF-FE-007](./RF-FE-007.md) (cálculo em `moeda.js`, venda de origem) e [RF-BE-008](../backend/RF-BE-008.md) (contrato de `/api/v1/contas-receber`).  
> **Consumido por:** [RF-FE-010](./RF-FE-010.md) (movimentos originados de contas) e [RF-FE-011](./RF-FE-011.md) (links do dashboard).

## História de usuário

Como **operador financeiro**, quero **ver o que tenho a receber, destacar o que está vencido, dar baixa quando o cliente pagar e lançar cobranças avulsas**, para **manter o caixa correto e cobrar a tempo**.

## Escopo

**Dentro do escopo (obrigatório):**

- **Lista de contas a receber** com resumo por situação, busca, filtros (situação, cliente, vencimento, origem) e paginação.
- **Baixa** de pagamento, **estorno da baixa** e **cancelamento** (com confirmação e motivo onde exigido).
- **Lançamento manual** e **edição** (limitada pela origem) de conta.
- **Detalhe** da conta com histórico de auditoria.
- Item **Contas a receber** no grupo **Financeiro** do menu, para `ADMIN` e `OPERADOR_FINANCEIRO` ([RF-FE-006](./RF-FE-006.md)).
- Reuso do `ClienteSelect` pelo `OPERADOR_FINANCEIRO`, que passa a ter leitura de clientes ([RF-BE-008](../backend/RF-BE-008.md)).

**Fora do escopo:** baixa parcial, juros e multa, envio de cobrança, boletos, conciliação bancária e exportação.

## Dependências introduzidas

Nenhuma biblioteca nova (RNF-015). Reutiliza `ListToolbar`, `Paginacao`, `StatusBadge`, `ConfirmModal`, `ErrorAlert`, `useUrlFilters`, `ClienteSelect`, o campo de moeda e as funções de `shared/lib` (`moeda.js` e formatação de datas, estendida com *dias em atraso*), sem copiá-los.

## Telas e rotas

Protegidas por `RequireAuth`, `RequireEmpresa` e `RequireRole` (`ADMIN`, `OPERADOR_FINANCEIRO`). Um `OPERADOR_COMERCIAL` que abra a URL vê "Acesso negado".

| Rota | Descrição |
| --- | --- |
| `/contas-receber` | Lista com **resumo**, busca ("Buscar por descrição ou cliente"), filtros e tabela. Filtros e página na URL (`?q=&status=&clienteId=&vencimentoDe=&vencimentoAte=&origem=&page=`). |
| `/contas-receber/nova` | Formulário de lançamento manual. |
| `/contas-receber/:id` | Detalhe da conta com ações e histórico; **Editar** abre o formulário. `RECEIVABLE_NOT_FOUND` exibe "Conta não encontrada". |

### Resumo (cartões)

Quatro cartões acima da tabela, a partir de `GET /contas-receber/resumo` (que ignora o filtro de situação): **A vencer**, **Vencidas**, **Pagas** e **Canceladas**, cada um com o **valor total** e a **quantidade** ("R$ 500,00 · 2 contas"). Cada cartão é um botão que aplica o respectivo filtro de situação (com `aria-pressed` no ativo). Os cartões acompanham os demais filtros (cliente, vencimento, busca) e exibem estado de carregamento próprio. O de **Vencidas** é destacado por **ícone e texto** ("Vencidas"), além da cor (RNF-060).

### Tabela

Colunas: vencimento, cliente, descrição (com "parcela 1/3" e "Venda nº 128", quando houver), valor (R$), situação e ações. A situação usa texto + ícone: "A vencer" (ou "Vence hoje"), "Vencida há N dias", "Paga em {data}", "Cancelada". O filtro **Situação** tem as opções: Em aberto (padrão), A vencer, Vencidas, Pagas, Canceladas e Todas. Ordenação padrão por vencimento crescente. No celular, a tabela vira lista de cartões (sem rolagem horizontal da página).

Estados da lista (RNF-062): carregamento, **vazio sem filtro** ("Nenhuma conta a receber. Lance uma conta ou confirme uma venda."), **vazio com filtro** ("Nenhuma conta encontrada para os filtros aplicados.", com **Limpar filtros**), erro com **Tentar novamente** e sucesso.

### Ações por conta (conforme a situação)

| Situação | Ações exibidas |
| --- | --- |
| A vencer / Vencida | **Dar baixa**, **Editar**, **Cancelar** (esta última **somente** para origem manual; para origem venda, o texto "Para cancelar, cancele a venda {nº}" substitui o botão) |
| Paga | **Estornar baixa** |
| Cancelada | Nenhuma (somente consulta) |

## Formulário da conta (lançamento e edição)

| Campo | Controle | Regras (Zod, espelhando o backend) | Mensagens |
| --- | --- | --- | --- |
| Cliente | `ClienteSelect` (ativos) | Obrigatório; **desabilitado** na edição de conta de venda | "Selecione o cliente." |
| Descrição | `input type="text"` | Obrigatória; *trim*; 3 a 200 | "Informe a descrição." |
| Valor (R$) | Campo de moeda pt-BR | Obrigatório; **maior que zero**; até 2 casas; **desabilitado** na edição de conta de venda | "Informe o valor." / "O valor deve ser maior que zero." |
| Vencimento | `input type="date"` | Obrigatório | "Informe o vencimento." |

O valor é enviado como decimal em *string* (`"250.00"`, RNF-FE-28) e `versao` vai oculto no `PUT`. Na conta de venda, a tela explica por que valor e cliente não mudam ("Estes dados vêm da venda nº 128.").

## Modais

- **Dar baixa:** resume cliente, descrição e valor; campo **Data do pagamento** (`input type="date"`, padrão hoje, **máximo hoje**). Texto: "Será lançada uma entrada de R$ 250,00 no fluxo de caixa." Botão **Confirmar pagamento** com estado de carregamento (RNF-FE-25).
- **Estornar baixa:** campo **Motivo** obrigatório (5 a 300, com contador) e texto "A conta voltará a ficar em aberto e será lançada uma saída de estorno no fluxo de caixa."
- **Cancelar conta:** campo **Motivo** obrigatório (5 a 300) e aviso "Esta ação não pode ser desfeita."
- Todos usam `ConfirmModal`/modal do `react-bootstrap`, com foco retornando ao botão de origem ao fechar.

## Comportamentos e mensagens

| Situação (resposta da API) | Comportamento na interface |
| --- | --- |
| Baixa `200` | "Pagamento registrado. Entrada lançada no fluxo de caixa." e atualização da linha, do resumo e do detalhe, sem recarregar a página. |
| Estorno `200` | "Baixa estornada. A conta voltou a ficar em aberto." |
| Cancelamento `200` | "Conta cancelada." |
| `POST` `201` / `PUT` `200` | "Conta lançada com sucesso." / "Conta atualizada com sucesso." e retorno à lista. |
| `400` `VALIDATION_ERROR` | Itens de `errors[]` ligados aos campos (inclusive `dataPagamento` futura); foco no primeiro inválido. |
| `422` `CUSTOMER_INVALID` | Erro no campo cliente: "Selecione um cliente ativo." |
| `422` `RECEIVABLE_INVALID_STATUS` | Alerta: "Esta conta mudou de situação e a operação não é mais possível." com **Recarregar dados** (ex.: baixa já feita por outra pessoa). |
| `422` `RECEIVABLE_LINKED_TO_SALE` | Alerta: "Esta conta foi gerada por uma venda. Para cancelá-la ou alterar o valor, cancele a venda." |
| `409` `VERSION_CONFLICT` | Alerta com **Recarregar dados** (RNF-FE-29). |
| `409` `CASH_MOVEMENT_DUPLICATE` | Alerta: "Este pagamento já foi lançado no caixa." com **Recarregar dados**. |
| `422` `COMPANY_NOT_ACTIVE` | Alerta para cadastrar ou ativar a empresa, com link para `/empresa`. |
| `404` `RECEIVABLE_NOT_FOUND` | Página "Conta não encontrada". |
| `403`, falha de rede, `5xx` | Como em [RF-FE-003](./RF-FE-003.md#comportamentos-e-mensagens); nada digitado é perdido. |

## Critérios de aceite

```gherkin
Cenário: Menu e acesso por perfil
  Dado um ADMIN ou OPERADOR_FINANCEIRO
  Então o menu exibe "Contas a receber" no grupo "Financeiro"
  E um OPERADOR_COMERCIAL não vê o item e, ao abrir "/contas-receber" pela URL, vê "Acesso negado"

Cenário: Lista vazia
  Dado que não há contas a receber
  Quando abro "/contas-receber"
  Então vejo "Nenhuma conta a receber. Lance uma conta ou confirme uma venda." e o botão "Nova conta"

Cenário: Resumo por situação
  Dado contas a vencer, vencidas, pagas e canceladas
  Então os cartões mostram total e quantidade de cada situação
  E ao ativar o cartão "Vencidas" a lista filtra por vencidas e a URL contém "status=VENCIDA"

Cenário: Conta vencida destacada sem depender de cor
  Dado uma conta com vencimento há 3 dias e sem baixa
  Então a linha exibe o ícone e o texto "Vencida há 3 dias"
  E uma conta que vence hoje exibe "Vence hoje" e não "Vencida"

Cenário: Lançamento manual
  Quando escolho o cliente, informo descrição "Serviço avulso", valor "250,00" e vencimento futuro e salvo
  Então o valor é enviado como "250.00"
  E vejo "Conta lançada com sucesso." e a conta na lista, como "A vencer"

Cenário: Validações do formulário
  Quando informo valor "0" ou deixo o vencimento em branco
  Então vejo "O valor deve ser maior que zero." ou "Informe o vencimento." e nenhuma requisição é enviada

Cenário: Baixa de pagamento
  Dado uma conta a vencer de "250,00"
  Quando clico em "Dar baixa", mantenho a data de hoje e confirmo
  Então vejo "Pagamento registrado. Entrada lançada no fluxo de caixa."
  E a conta passa a "Paga em {data}", sai de "Em aberto" e o resumo é atualizado sem recarregar a página

Cenário: Data de pagamento futura
  Dado o modal de baixa
  Então o campo de data não aceita data posterior a hoje e a API 400 é exibida no campo, sem baixa

Cenário: Baixa sem duplicidade
  Quando clico duas vezes em "Confirmar pagamento"
  Então somente uma requisição é enviada e o botão exibe o estado de carregamento
  E se a API responder 422 com code RECEIVABLE_INVALID_STATUS vejo o aviso com "Recarregar dados" e nenhum segundo pagamento é exibido

Cenário: Estorno da baixa
  Dado uma conta paga
  Quando clico em "Estornar baixa", informo o motivo e confirmo
  Então vejo "Baixa estornada. A conta voltou a ficar em aberto." e a conta volta a "A vencer" ou "Vencida"
  E o estorno sem motivo é bloqueado com mensagem no campo

Cenário: Cancelamento de conta manual
  Dado uma conta manual em aberto
  Quando clico em "Cancelar", informo o motivo e confirmo
  Então a conta aparece como "Cancelada" e não oferece mais ações

Cenário: Conta de venda não é cancelada aqui
  Dado uma conta gerada pela venda nº 128
  Então não há botão "Cancelar" e vejo "Para cancelar, cancele a venda 128"
  E na edição o valor e o cliente estão desabilitados com a explicação, mas o vencimento pode ser alterado

Cenário: Conta paga ou cancelada não é editável
  Dado uma conta paga ou cancelada
  Então não há botões "Editar", "Dar baixa" nem "Cancelar"

Cenário: Filtros na URL
  Quando filtro por situação "Vencidas", cliente "Maria da Silva" e vencimento de 01/12/2026 a 31/12/2026
  Então a lista mostra somente as contas correspondentes e a URL contém os filtros
  E ao recarregar a página os filtros se mantêm

Cenário: Detalhe e histórico
  Dado uma conta que foi baixada e estornada
  Quando abro "/contas-receber/:id"
  Então vejo os dados, a venda de origem (quando houver) e o histórico cronológico com usuário e data e hora de cada ação

Cenário: Conflito de versão
  Dado que a API responde 409 com code VERSION_CONFLICT
  Quando salvo ou dou baixa
  Então vejo o aviso com "Recarregar dados" e os dados digitados não são perdidos antes da escolha

Cenário: Acessibilidade e responsividade
  Então todos os campos têm rótulo, os erros são anunciados, o foco vai ao primeiro campo inválido e os cartões de resumo têm nome acessível com valor e quantidade
  E lista, formulário e modais funcionam por teclado e em 360 px sem rolagem horizontal da página
```

## Requisitos não funcionais com destaque neste requisito

RNF-FE-01, RNF-FE-03, RNF-FE-04, RNF-FE-16, RNF-FE-20 a RNF-FE-23, RNF-FE-25, RNF-FE-27 a RNF-FE-29, RNF-033, RNF-060, RNF-061, RNF-062, RNF-097.

## Testes previstos

Implementados na fase de testes (RNF-016). Até lá, os critérios de aceite são verificados manualmente no navegador, contra o backend local.

- **Unitários:** *schema* Zod da conta, rótulo de situação (vence hoje × vencida, dias em atraso) com data simulada, conversões de valor, `useUrlFilters` com os filtros da lista.
- **Componente/integração (Vitest + RTL + MSW):** lista (estados, filtros, URL, cartões de resumo), formulário, modais de baixa, estorno e cancelamento (inclusive `RECEIVABLE_INVALID_STATUS`, `RECEIVABLE_LINKED_TO_SALE` e `CASH_MOVEMENT_DUPLICATE` simulados), ações por situação e origem, e acesso por perfil.
- **Acessibilidade:** `vitest-axe` na lista (com resumo), no formulário, no detalhe e nos modais.

## Pontos de atenção ao revisar código gerado por IA

- Situação "vencida" calculada com a data do navegador/UTC em vez da informada pelo servidor (a API já devolve `status` e `diasEmAtraso`); `Date` sem tratar o fuso.
- Baixa com atualização otimista que mostra "paga" antes da resposta, ou sem tratar a corrida/duplo clique; botão que continua clicável durante a requisição.
- Resumo calculado no navegador sobre a página atual, em vez de `GET /contas-receber/resumo`; cartões que não acompanham os filtros.
- Valor tratado como `Number`/`float`; botão "Cancelar" exibido em conta de venda; edição de valor liberada em conta de venda.
- Situação comunicada só por cor; cartões clicáveis sem `aria-pressed` ou sem rótulo acessível.
- Seletor de clientes próprio em vez de `ClienteSelect`; `OPERADOR_FINANCEIRO` com botões de escrita de clientes.
- Mensagem genérica ("Erro ao processar") no lugar das mensagens de negócio por `code`; decisão pelo texto.
- Filtros fora da URL; paginação no navegador.

## Extensões opcionais (desafios)

1. Baixa em lote de várias contas selecionadas, com relatório de falhas.
2. Mensagem de cobrança pronta (copiar texto) para contas vencidas.
3. Exportação da lista filtrada em CSV.

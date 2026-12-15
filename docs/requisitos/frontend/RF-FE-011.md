# RF-FE-011 — Dashboard comercial e financeiro

> **Branch:** `feat/rf-fe-011-dashboard`  
> **Funcionalidade:** F11 — Dashboard Comercial e Financeiro (F10 na especificação original)  
> **Dependências:** [RF-FE-002](./RF-FE-002.md) (layout e guardas), [RF-FE-003](./RF-FE-003.md) (`ClienteSelect`, `useUrlFilters`), [RF-FE-006](./RF-FE-006.md) (menu), [RF-FE-007](./RF-FE-007.md), [RF-FE-008](./RF-FE-008.md), [RF-FE-009](./RF-FE-009.md) e [RF-FE-010](./RF-FE-010.md) (telas de destino dos *links* de detalhamento) e [RF-BE-011](../backend/RF-BE-011.md) (contrato de `GET /api/v1/dashboard/comercial-financeiro`).  
> **Consumido por:** —

## História de usuário

Como **administrador**, quero **um painel com faturamento, contas a receber, contas a pagar, inadimplência e principais clientes, que eu possa filtrar por período, cliente e situação**, para **entender a saúde do negócio de relance e ir direto aos detalhes do que preciso resolver**.

## Escopo

**Dentro do escopo (obrigatório):**

- Tela **Dashboard** com filtros (período, cliente e situação) e os indicadores: **faturamento**, **contas a receber**, **contas a pagar**, **inadimplência** e **principais clientes**.
- Estados de carregamento, vazio, erro e sucesso por tela, e atualização manual.
- *Links* de **detalhamento** de cada indicador para a tela de origem, já filtrada.
- Item **Dashboard** no menu, **somente** para `ADMIN`.

**Fora do escopo:** gráficos e séries históricas, comparação com período anterior, metas, exportação, personalização do painel e atualização automática periódica.

## Dependências introduzidas

Nenhuma biblioteca nova (RNF-015). Os indicadores são exibidos em cartões e tabelas acessíveis, sem biblioteca de gráficos. Usa a formatação monetária e de datas de `shared/lib`.

## Telas e rotas

Protegida por `RequireAuth`, `RequireEmpresa` e `RequireRole` (`ADMIN`). Os demais perfis que abram a URL veem "Acesso negado" e nenhuma requisição de dados é feita.

| Rota | Descrição |
| --- | --- |
| `/dashboard` | Painel único. Filtros na URL: `?de=&ate=&clienteId=&situacao=`. |

### Filtros

| Controle | Regras |
| --- | --- |
| **De** e **Até** (`input type="date"`) | Padrão: primeiro dia do mês corrente e hoje. `De` ≤ `Até`; intervalo de até 366 dias. "A data inicial não pode ser posterior à data final." / "Escolha um período de até 1 ano." |
| **Atalhos de período** | "Este mês", "Mês anterior", "Últimos 30 dias" e "Este ano" (`aria-pressed` no ativo). |
| **Cliente** | `ClienteSelect` (opcional) com **Limpar**. Afeta faturamento, contas a receber, inadimplência e principais clientes. |
| **Situação das contas** (`select`) | Todas (padrão), A vencer, Vencidas, Pagas. Afeta **somente** os cartões de contas a receber e a pagar. |

Os filtros são aplicados ao clicar em **Aplicar filtros** (ou em um atalho de período) e ficam na URL. **Limpar filtros** restaura os padrões. Texto de apoio fixo sob os filtros ("Faturamento considera a data da venda; contas e inadimplência consideram o vencimento. Contas a pagar não são filtradas por cliente.") e a **data de referência** ("Vencido = vencimento anterior a {hoje}") são sempre visíveis, para que os números possam ser conferidos.

## Indicadores

Cada indicador é uma `<section>` com título (`h2`) e valores em texto (RNF-FE-24). O valor principal usa tipografia grande (≥ 24 px em negrito, RNF-FE §2.2). Os números vêm **prontos da API**: o frontend NÃO soma, não recalcula e não arredonda indicadores.

| Indicador | Conteúdo exibido | Detalhamento (link) |
| --- | --- | --- |
| **Faturamento** | Total (R$), quantidade de vendas e ticket médio | `/vendas?status=CONFIRMADA&de=&ate=&clienteId=` |
| **Contas a receber** | **A vencer**, **Vencidas** e **Pagas** (valor e quantidade) e **Total em aberto** (a vencer + vencidas) | `/contas-receber?status=ABERTA`, `…=VENCIDA`, `…=PAGA` e `EM_ABERTO`, com `vencimentoDe`, `vencimentoAte` e `clienteId` |
| **Contas a pagar** | Os mesmos quatro valores | `/contas-pagar?status=…&vencimentoDe=&vencimentoAte=` (sem cliente) |
| **Inadimplência** | Valor vencido, quantidade de contas, clientes inadimplentes e **taxa** (%) | `/contas-receber?status=VENCIDA&vencimentoDe=&vencimentoAte=&clienteId=` |
| **Principais clientes** | Tabela (posição, cliente, faturamento e nº de vendas), até 5 linhas | Link do cliente: `/vendas?clienteId=&status=CONFIRMADA&de=&ate=` |

- **Contas a pagar** e **contas a receber** ficam em **seções separadas**, com títulos distintos e nenhum total combinado (RF-BE-011, RN-05).
- Os *links* só aparecem quando a tela de destino existe para o perfil (como o painel é só do `ADMIN`, todos aparecem) e **repassam os mesmos filtros** (período, cliente e situação, nos nomes de parâmetros de cada tela).
- **Taxa de inadimplência** vem como percentual com 2 casas e é exibida como "63,64%" (formatação pt-BR); ao lado, um texto de ajuda ("Vencido ÷ valor que já deveria ter sido recebido no período") em `aria-describedby`.
- **Situação ≠ Todas:** os grupos fora da seleção aparecem como "—" com o texto "fora do filtro de situação", e não como R$ 0,00, para não parecerem valores reais.
- **Valores zerados** são exibidos normalmente ("R$ 0,00"); o vazio total é tratado abaixo.

### Estados (RNF-062)

| Estado | Comportamento |
| --- | --- |
| Carregamento | Cada seção mostra um indicador de carregamento (`spinner-border` com texto acessível "Carregando…") sem deslocar o layout; filtros ficam desabilitados durante a requisição. |
| **Sem dados** | Quando faturamento, contas e ranking vêm zerados/vazios: "Ainda não há vendas ou contas no período selecionado." com links para **Nova venda** e **Nova conta a receber**. Os filtros continuam disponíveis. |
| Erro | `ErrorAlert` com **Tentar novamente**; os filtros preenchidos são mantidos. |
| Sucesso | Indicadores e ranking exibidos, com "Atualizado em {data e hora}" (`geradoEm` no fuso da empresa) e o botão **Atualizar**. |

## Comportamentos e mensagens

| Situação (resposta da API) | Comportamento na interface |
| --- | --- |
| `400` `VALIDATION_ERROR` | Erros ligados aos campos de filtro; foco no primeiro inválido; a tela mantém os últimos indicadores válidos. |
| `422` `CUSTOMER_INVALID` | Erro no campo cliente: "Selecione um cliente válido." |
| `422` `COMPANY_NOT_ACTIVE` | Alerta para cadastrar ou ativar a empresa, com link para `/empresa`. |
| `403` | Página "Acesso negado". |
| Falha de rede / `5xx` | `ErrorAlert` com **Tentar novamente**. |

## Critérios de aceite

```gherkin
Cenário: Menu e acesso por perfil
  Dado um ADMIN
  Então o menu exibe "Dashboard"
  E um OPERADOR_COMERCIAL ou OPERADOR_FINANCEIRO não vê o item e, ao abrir "/dashboard" pela URL, vê "Acesso negado" sem nenhuma requisição de dados

Cenário: Período padrão e atualização
  Quando o ADMIN abre "/dashboard" em 15/12/2026
  Então os filtros mostram De "01/12/2026" e Até "15/12/2026", a URL é atualizada e os indicadores são carregados
  E o botão "Atualizar" recarrega os dados e muda o "Atualizado em"

Cenário: Indicadores centrais exibidos
  Dado o conjunto de dados de referência de RF-BE-011 (período 01/12/2026 a 31/12/2026, referência 15/12/2026)
  Então vejo Faturamento "R$ 1.500,00" com 2 vendas e ticket médio "R$ 750,00"
  E Contas a receber: A vencer "R$ 500,00", Vencidas "R$ 350,00", Pagas "R$ 200,00" e Total em aberto "R$ 850,00"
  E Contas a pagar: A vencer "R$ 800,00", Vencidas "R$ 1.200,00", Pagas "R$ 400,00" e Total em aberto "R$ 2.000,00"
  E Inadimplência: valor vencido "R$ 350,00", 2 contas, 2 clientes e taxa "63,64%"
  E os valores são exatamente os devolvidos pela API, sem recálculo no navegador

Cenário: A pagar e a receber separados
  Então "Contas a pagar" e "Contas a receber" são seções distintas, com títulos próprios, e nenhum total as combina
  E contas a pagar em aberto e vencidas aparecem em valores separados dos de contas a receber

Cenário: Vendas canceladas não somam faturamento
  Dado vendas canceladas no período
  Então o faturamento exibido é o devolvido pela API (sem elas) e o link de detalhamento filtra "status=CONFIRMADA"

Cenário: Principais clientes
  Então a tabela lista os clientes em ordem de faturamento com posição, nome, faturamento e nº de vendas
  E o nome do cliente é um link para as vendas confirmadas dele no período

Cenário: Filtro por período
  Quando altero o período para 01/12 a 12/12 e aplico
  Então os indicadores são recalculados pela API, a URL contém "de=2026-12-01" e "ate=2026-12-12", e ao recarregar os valores se mantêm

Cenário: Filtro por cliente
  Quando escolho o cliente "Cliente A"
  Então faturamento, contas a receber, inadimplência e ranking passam a considerar só esse cliente
  E contas a pagar não mudam e a nota "Contas a pagar não são filtradas por cliente." está visível

Cenário: Filtro por situação
  Quando escolho a situação "Vencidas"
  Então os cartões de contas mostram valor só em "Vencidas" e "—" nos demais grupos com o texto "fora do filtro de situação"
  E faturamento, inadimplência e ranking não mudam

Cenário: Detalhamento
  Quando clico no valor de "Vencidas" em contas a receber
  Então abro "/contas-receber" já filtrada por "status=VENCIDA", o mesmo período e o mesmo cliente
  E o total de contas listadas corresponde à quantidade exibida no cartão

Cenário: Taxa e ajuda
  Então a taxa aparece como "63,64%" com texto de ajuda associado por aria-describedby

Cenário: Sem dados
  Dado uma empresa sem vendas nem contas
  Então vejo "Ainda não há vendas ou contas no período selecionado." com os links "Nova venda" e "Nova conta a receber", e os valores zerados nos cartões

Cenário: Filtros inválidos
  Quando informo De posterior a Até ou um período maior que 1 ano
  Então vejo a mensagem no campo e nenhuma requisição é enviada

Cenário: Erro e nova tentativa
  Dado que a API falha
  Então vejo "Tentar novamente" e os filtros preenchidos são mantidos

Cenário: Acessibilidade e responsividade
  Então cada indicador é uma seção com título, os valores são texto (não imagem), os links têm nome acessível específico (ex.: "Ver contas a receber vencidas") e o foco vai ao primeiro campo inválido
  E a tela funciona por teclado e em 360 px sem rolagem horizontal da página
```

## Requisitos não funcionais com destaque neste requisito

RNF-FE-01, RNF-FE-03, RNF-FE-04, RNF-FE-16, RNF-FE-20 a RNF-FE-24, RNF-FE-27, RNF-FE-28, RNF-FE-29, RNF-033, RNF-060, RNF-061, RNF-062.

## Testes previstos

Implementados na fase de testes (RNF-016). Até lá, os critérios de aceite são verificados manualmente no navegador, contra o backend local, conferindo os números com as consultas SQL de [RF-BE-011](../backend/RF-BE-011.md#consultas-de-sanidade-sql).

- **Unitários:** validação de período e atalhos, montagem dos *links* de detalhamento (parâmetros de cada tela), formatação de percentual e de valores, exibição de grupos fora do filtro.
- **Componente/integração (Vitest + RTL + MSW):** painel com a resposta do conjunto de referência (valores exatamente iguais), filtros e URL, estados (carregamento, sem dados, erro) e acesso por perfil.
- **Acessibilidade:** `vitest-axe` no painel em todos os estados.

## Pontos de atenção ao revisar código gerado por IA

- Indicadores **recalculados ou arredondados no navegador** (somas em `Number`, taxa calculada no frontend), em vez de exibir o devolvido pela API.
- Contas a pagar somadas às a receber em algum cartão; "Total em aberto" calculado somando valores já formatados.
- Filtro de cliente enviado às contas a pagar; filtro de situação aplicado ao faturamento ou à inadimplência.
- Filtros fora da URL; requisição a cada tecla ou a cada mudança de campo; resposta antiga sobrescrevendo a nova (corrida) ao trocar filtros rapidamente.
- Grupos fora do filtro exibidos como R$ 0,00; cores como única indicação de "vencido".
- Biblioteca de gráficos ou de cartões instalada sem necessidade (RNF-015).
- Datas convertidas com `Date`/UTC e deslocando o dia; "hoje" calculado no navegador sem relação com a `dataReferencia` da API.
- Link de detalhamento com nomes de parâmetros diferentes dos usados pelas telas de destino.

## Extensões opcionais (desafios)

1. Gráficos acessíveis (com tabela alternativa) de faturamento e inadimplência por mês.
2. Comparação com o período anterior (variação de cada indicador).
3. Exportação do painel (CSV ou impressão) e salvamento de conjuntos de filtros favoritos.

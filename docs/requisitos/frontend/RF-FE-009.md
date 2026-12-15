# RF-FE-009 — Contas a pagar

> **Branch:** `feat/rf-fe-009-contas-pagar`  
> **Funcionalidade:** F09 — Contas a Pagar (F08 na especificação original)  
> **Dependências:** [RF-FE-008](./RF-FE-008.md) (padrão de tela, resumo, modais de baixa, estorno e cancelamento, que este requisito **espelha**), [RF-FE-004](./RF-FE-004.md) (`FornecedorSelect`), [RF-FE-002](./RF-FE-002.md) (layout e guardas), [RF-FE-006](./RF-FE-006.md) (menu) e [RF-BE-009](../backend/RF-BE-009.md) (contrato de `/api/v1/contas-pagar`).  
> **Consumido por:** [RF-FE-010](./RF-FE-010.md) (movimentos originados de contas) e [RF-FE-011](./RF-FE-011.md) (links do dashboard).

## História de usuário

Como **operador financeiro**, quero **lançar as contas que preciso pagar, ver o que vence e o que está atrasado, e dar baixa quando pagar**, para **não atrasar pagamentos e manter o caixa correto**.

## Escopo

**Dentro do escopo (obrigatório):**

- **Lista de contas a pagar** com resumo por situação, busca, filtros (situação, fornecedor, vencimento) e paginação.
- **Lançamento manual** (com fornecedor opcional), **edição**, **baixa**, **estorno da baixa** e **cancelamento**.
- **Detalhe** da conta com histórico de auditoria.
- Item **Contas a pagar** no grupo **Financeiro** do menu, para `ADMIN` e `OPERADOR_FINANCEIRO`.

**Fora do escopo:** parcelamento, contas recorrentes, baixa parcial, anexos de comprovante, conciliação bancária e telas de compras.

## Dependências introduzidas

Nenhuma biblioteca nova (RNF-015). Esta tela **reutiliza** os componentes e hooks de [RF-FE-008](./RF-FE-008.md) (cartões de resumo, rótulos de situação, modais de baixa, estorno e cancelamento), extraindo-os para `shared/ui` quando ainda estiverem dentro de `features/contasreceber`, **sem copiá-los** (RNF-FE-01). A feature passa a diferir só pelo recurso (`contas-pagar`), pelo seletor (`FornecedorSelect`, opcional) e pelos textos.

## Telas e rotas

Protegidas por `RequireAuth`, `RequireEmpresa` e `RequireRole` (`ADMIN`, `OPERADOR_FINANCEIRO`). Um `OPERADOR_COMERCIAL` que abra a URL vê "Acesso negado".

| Rota | Descrição |
| --- | --- |
| `/contas-pagar` | Lista com **resumo**, busca ("Buscar por descrição ou fornecedor"), filtros e tabela. URL: `?q=&status=&fornecedorId=&semFornecedor=&vencimentoDe=&vencimentoAte=&page=`. |
| `/contas-pagar/nova` | Formulário de lançamento manual. |
| `/contas-pagar/:id` | Detalhe com ações e histórico; **Editar** abre o formulário. `PAYABLE_NOT_FOUND` exibe "Conta não encontrada". |

**Resumo, tabela e ações:** como em [RF-FE-008](./RF-FE-008.md#telas-e-rotas) (cartões **A vencer**, **Vencidas**, **Pagas** e **Canceladas**, com valor e quantidade, que aplicam o filtro de situação). Colunas: vencimento, fornecedor ("Sem fornecedor" quando nulo), descrição, valor, situação e ações. Todas as contas são manuais nesta fase, portanto **Cancelar** sempre aparece em conta em aberto. O filtro **Fornecedor** (`FornecedorSelect` com **Limpar**) tem a opção adicional "Sem fornecedor" (`semFornecedor=true`). Textos de situação: "A vencer", "Vence hoje", "Vencida há N dias", "Paga em {data}", "Cancelada".

Estados da lista (RNF-062): carregamento, **vazio sem filtro** ("Nenhuma conta a pagar. Lance a primeira conta."), **vazio com filtro** ("Nenhuma conta encontrada para os filtros aplicados.", com **Limpar filtros**), erro com **Tentar novamente** e sucesso.

## Formulário da conta (lançamento e edição)

| Campo | Controle | Regras (Zod, espelhando o backend) | Mensagens |
| --- | --- | --- | --- |
| Fornecedor | `FornecedorSelect` (ativos) com a opção "Sem fornecedor" | Opcional | — |
| Descrição | `input type="text"` | Obrigatória; *trim*; 3 a 200 | "Informe a descrição." |
| Valor (R$) | Campo de moeda pt-BR | Obrigatório; **maior que zero**; até 2 casas | "Informe o valor." / "O valor deve ser maior que zero." |
| Vencimento | `input type="date"` | Obrigatório | "Informe o vencimento." |

Valor enviado como decimal em *string* (RNF-FE-28); `versao` oculto no `PUT`. Conta `PAGA` ou `CANCELADA` não abre para edição.

## Modais

- **Dar baixa:** resume fornecedor, descrição e valor; **Data do pagamento** (padrão hoje, **máximo hoje**). Texto: "Será lançada uma saída de R$ 1.800,00 no fluxo de caixa."
- **Estornar baixa:** **Motivo** obrigatório (5 a 300). Texto: "A conta voltará a ficar em aberto e será lançada uma entrada de estorno no fluxo de caixa."
- **Cancelar conta:** **Motivo** obrigatório (5 a 300) e aviso "Esta ação não pode ser desfeita."

## Comportamentos e mensagens

| Situação (resposta da API) | Comportamento na interface |
| --- | --- |
| Baixa `200` | "Pagamento registrado. Saída lançada no fluxo de caixa." e atualização da linha, do resumo e do detalhe. |
| Estorno `200` | "Baixa estornada. A conta voltou a ficar em aberto." |
| Cancelamento `200` | "Conta cancelada." |
| `POST` `201` / `PUT` `200` | "Conta lançada com sucesso." / "Conta atualizada com sucesso." e retorno à lista. |
| `400` `VALIDATION_ERROR` | Itens de `errors[]` ligados aos campos; foco no primeiro inválido. |
| `422` `SUPPLIER_INVALID` | Erro no campo fornecedor: "Selecione um fornecedor ativo." |
| `422` `PAYABLE_INVALID_STATUS` | Alerta: "Esta conta mudou de situação e a operação não é mais possível." com **Recarregar dados**. |
| `409` `VERSION_CONFLICT` | Alerta com **Recarregar dados** (RNF-FE-29). |
| `409` `CASH_MOVEMENT_DUPLICATE` | Alerta: "Este pagamento já foi lançado no caixa." com **Recarregar dados**. |
| `422` `COMPANY_NOT_ACTIVE` | Alerta para cadastrar ou ativar a empresa, com link para `/empresa`. |
| `404` `PAYABLE_NOT_FOUND` | Página "Conta não encontrada". |
| `403`, falha de rede, `5xx` | Como em [RF-FE-003](./RF-FE-003.md#comportamentos-e-mensagens); nada digitado é perdido. |

## Critérios de aceite

```gherkin
Cenário: Menu e acesso por perfil
  Dado um ADMIN ou OPERADOR_FINANCEIRO
  Então o menu exibe "Contas a pagar" no grupo "Financeiro"
  E um OPERADOR_COMERCIAL não vê o item e, ao abrir "/contas-pagar" pela URL, vê "Acesso negado"

Cenário: Lista vazia
  Dado que não há contas a pagar
  Quando abro "/contas-pagar"
  Então vejo "Nenhuma conta a pagar. Lance a primeira conta." e o botão "Nova conta"

Cenário: Resumo em aberto e vencidas separados
  Dado contas a vencer, vencidas, pagas e canceladas
  Então os cartões mostram "A vencer" e "Vencidas" em separado, com valor e quantidade
  E nenhum valor de contas a receber aparece nesta tela

Cenário: Conta vencida destacada sem depender de cor
  Dado uma conta com vencimento há 2 dias e sem baixa
  Então a linha exibe o ícone e o texto "Vencida há 2 dias"
  E uma conta que vence hoje exibe "Vence hoje"

Cenário: Lançamento com e sem fornecedor
  Quando informo descrição "Aluguel de dezembro", valor "1.800,00", vencimento e o fornecedor "Imobiliária Alfa" e salvo
  Então o valor é enviado como "1800.00" e vejo "Conta lançada com sucesso."
  E um lançamento com "Sem fornecedor" também é salvo e exibido como "Sem fornecedor"

Cenário: Validações do formulário
  Quando informo valor "0", deixo a descrição ou o vencimento em branco
  Então vejo as mensagens nos campos e nenhuma requisição é enviada

Cenário: Baixa de pagamento
  Dado uma conta a vencer de "1.800,00"
  Quando clico em "Dar baixa", mantenho a data de hoje e confirmo
  Então vejo "Pagamento registrado. Saída lançada no fluxo de caixa."
  E a conta passa a "Paga em {data}" e o resumo é atualizado sem recarregar a página

Cenário: Baixa sem duplicidade e data futura
  Quando clico duas vezes em "Confirmar pagamento"
  Então somente uma requisição é enviada e o botão exibe o estado de carregamento
  E o campo de data não aceita data posterior a hoje

Cenário: Estorno da baixa
  Dado uma conta paga
  Quando clico em "Estornar baixa", informo o motivo e confirmo
  Então vejo "Baixa estornada. A conta voltou a ficar em aberto." e a conta volta a "A vencer" ou "Vencida"

Cenário: Cancelamento
  Dado uma conta em aberto
  Quando clico em "Cancelar", informo o motivo e confirmo
  Então a conta aparece como "Cancelada" e não oferece mais ações

Cenário: Conta paga ou cancelada não é editável
  Dado uma conta paga ou cancelada
  Então não há botões "Editar", "Dar baixa" nem "Cancelar"

Cenário: Filtros na URL
  Quando filtro por situação "Vencidas", fornecedor "Imobiliária Alfa" e vencimento de 01/12/2026 a 31/12/2026
  Então a lista mostra somente as contas correspondentes e a URL contém os filtros
  E "Sem fornecedor" gera "semFornecedor=true"
  E ao recarregar a página os filtros se mantêm

Cenário: Detalhe e histórico
  Dado uma conta baixada e estornada
  Quando abro "/contas-pagar/:id"
  Então vejo os dados e o histórico cronológico com usuário e data e hora de cada ação

Cenário: Conflito de versão e conta alterada por outra pessoa
  Dado que a API responde 409 com VERSION_CONFLICT ou 422 com PAYABLE_INVALID_STATUS
  Então vejo o aviso com "Recarregar dados" e os dados digitados não são perdidos antes da escolha

Cenário: Acessibilidade e responsividade
  Então todos os campos têm rótulo, os erros são anunciados, o foco vai ao primeiro campo inválido e os cartões de resumo têm nome acessível com valor e quantidade
  E lista, formulário e modais funcionam por teclado e em 360 px sem rolagem horizontal da página
```

## Requisitos não funcionais com destaque neste requisito

RNF-FE-01, RNF-FE-03, RNF-FE-04, RNF-FE-16, RNF-FE-20 a RNF-FE-23, RNF-FE-25, RNF-FE-27 a RNF-FE-29, RNF-033, RNF-060, RNF-061, RNF-062, RNF-097.

## Testes previstos

Implementados na fase de testes (RNF-016). Até lá, os critérios de aceite são verificados manualmente no navegador, contra o backend local.

- **Unitários:** *schema* Zod da conta, rótulo de situação com data simulada, `useUrlFilters` com os filtros (inclusive `semFornecedor`).
- **Componente/integração (Vitest + RTL + MSW):** lista (estados, filtros, URL, resumo), formulário com e sem fornecedor, modais de baixa, estorno e cancelamento (`PAYABLE_INVALID_STATUS` e `CASH_MOVEMENT_DUPLICATE` simulados) e acesso por perfil.
- **Acessibilidade:** `vitest-axe` na lista, no formulário, no detalhe e nos modais.

## Pontos de atenção ao revisar código gerado por IA

- Cópia integral de [RF-FE-008](./RF-FE-008.md) com nomes trocados, duplicando resumo, modais e rótulos em vez de reutilizar os componentes compartilhados.
- Textos trocados na cópia: "Entrada" onde deveria ser "Saída" na baixa, "cliente" no lugar de "fornecedor".
- Contas a pagar somadas às a receber em algum cartão, ou resumo calculado no navegador.
- Fornecedor tratado como obrigatório; "Sem fornecedor" ausente do filtro.
- Mesmos riscos de [RF-FE-008](./RF-FE-008.md#pontos-de-atenção-ao-revisar-código-gerado-por-ia): situação por data do navegador, atualização otimista da baixa, `float` em valores, situação só por cor, mensagens genéricas.

## Extensões opcionais (desafios)

1. Parcelamento do lançamento (gerar N contas de uma vez).
2. Contas recorrentes (aluguel, assinaturas) geradas por regra mensal.
3. Alerta no cabeçalho com o número de contas que vencem hoje.

# RF-FE-007 — Registro de vendas

> **Branch:** `feat/rf-fe-007-vendas`  
> **Funcionalidade:** F07 — Registro de Vendas (F06 na especificação original)  
> **Dependências:** [RF-FE-002](./RF-FE-002.md) (layout e guardas), [RF-FE-003](./RF-FE-003.md) (`ClienteSelect`, `ListToolbar`, `Paginacao`, `StatusBadge`, `useUrlFilters`), [RF-FE-005](./RF-FE-005.md) (`ItemCatalogoSelect` e máscara de moeda), [RF-FE-006](./RF-FE-006.md) (menu) e [RF-BE-007](../backend/RF-BE-007.md) (contrato de `/api/v1/vendas`).  
> **Consumido por:** [RF-FE-008](./RF-FE-008.md) (link para a venda de origem de uma conta) e [RF-FE-011](./RF-FE-011.md) (links do dashboard).

## História de usuário

Como **operador comercial**, quero **lançar uma venda com vários itens, ver o total se atualizar enquanto monto o pedido, confirmá-la com as condições de pagamento e, se preciso, cancelá-la com justificativa**, para **registrar o faturamento rapidamente e sem erros de conta**.

## Escopo

**Dentro do escopo (obrigatório):**

- **Lista de vendas** com busca, filtros (status, cliente, período) e paginação.
- **Formulário de venda** (rascunho) com tabela de itens editável, **total calculado em tempo real**, salvar rascunho, excluir rascunho e **confirmar** (modal de parcelas e primeiro vencimento).
- **Detalhe** da venda confirmada ou cancelada em modo leitura, com **cancelamento** (motivo obrigatório), resumo das contas a receber geradas e **histórico de auditoria**.
- Funções de cálculo monetário sem `float` acrescentadas a `shared/lib/moeda.js` (criado em [RF-FE-005](./RF-FE-005.md)).
- Funções de formatação de datas em `shared/lib` (data `AAAA-MM-DD` como `dd/mm/aaaa`, e data e hora no fuso da empresa), reutilizadas por [RF-FE-008](./RF-FE-008.md) a [RF-FE-011](./RF-FE-011.md) (RNF-FE-28).
- Item **Vendas** no menu para `ADMIN` e `OPERADOR_COMERCIAL`.

**Fora do escopo:** desconto, frete e impostos; impressão ou PDF do pedido; edição de venda confirmada; devolução parcial; cadastro rápido de cliente ou item dentro da tela (extensão); cobrança e baixa (são de [RF-FE-008](./RF-FE-008.md)).

## Dependências introduzidas

Nenhuma biblioteca nova (RNF-015). Usa React Hook Form (`useFieldArray` para a tabela de itens), Zod, TanStack Query e `react-bootstrap`. O cálculo monetário é próprio, com inteiros (`BigInt`), acrescentado a `shared/lib/moeda.js` (que já faz máscara e conversão em texto, sem `Number`); o campo de moeda é o de [RF-FE-005](./RF-FE-005.md) (se ainda estiver dentro de `features/catalogo`, é extraído para `shared/ui` sem duplicar, RNF-FE-01).

## Telas e rotas

Protegidas por `RequireAuth`, `RequireEmpresa` e `RequireRole` (`ADMIN`, `OPERADOR_COMERCIAL`). Um `OPERADOR_FINANCEIRO` que abra a URL vê "Acesso negado".

| Rota | Descrição |
| --- | --- |
| `/vendas` | Lista: busca ("Buscar por número ou cliente"), filtro **Status** (Todas, Rascunho, Confirmada, Cancelada; padrão Todas), filtro **Cliente** (`ClienteSelect` com **Limpar**), **Período** (`De` e `Até`, `input type="date"`), tabela (nº, data, cliente, total, status, ação **Abrir**), paginação e **Nova venda**. Filtros e página ficam na URL (`?q=&status=&clienteId=&de=&ate=&page=`). |
| `/vendas/nova` | Formulário de nova venda (rascunho). |
| `/vendas/:id` | Rascunho: formulário de edição. Confirmada ou cancelada: detalhe somente leitura. `SALE_NOT_FOUND` exibe "Venda não encontrada". |

Estados da lista (RNF-062): carregamento, **vazio sem filtro** ("Nenhuma venda registrada. Registre a primeira venda."), **vazio com filtro** ("Nenhuma venda encontrada para os filtros aplicados.", com **Limpar filtros**), erro com **Tentar novamente** e sucesso. O status usa **texto** ("Rascunho", "Confirmada", "Cancelada") e não só cor (RNF-060); vendas canceladas aparecem na lista com o selo e valor riscado visualmente **e** com o texto "Cancelada". No rascunho, a coluna "Nº" mostra "—".

## Formulário da venda

| Campo | Controle | Regras (Zod, espelhando o backend) | Mensagens |
| --- | --- | --- | --- |
| Cliente | `ClienteSelect` (somente ativos) | Obrigatório | "Selecione o cliente." |
| Data da venda | `input type="date"` | Obrigatória; padrão hoje (no fuso da empresa) | "Informe a data da venda." |
| Observação | `textarea` | Opcional; até 500, com contador | — |
| Itens | Tabela editável (abaixo) | 0 a 100 linhas; ao menos 1 para **confirmar** | "Adicione ao menos um item para confirmar a venda." |

**Tabela de itens** (`useFieldArray`): para adicionar, o usuário escolhe o item no `ItemCatalogoSelect` (produtos e serviços ativos), que cria uma linha com o **preço do catálogo**. Cada linha tem:

| Coluna | Controle | Regras | Mensagens |
| --- | --- | --- | --- |
| Item | Texto (nome, código e selo "Produto"/"Serviço") | Somente leitura | — |
| Quantidade | `input` `inputMode="decimal"` | Obrigatória; **maior que zero**; até 3 casas; máximo `999.999,999` | "Informe uma quantidade maior que zero." |
| Preço unitário (R$) | Campo de moeda pt-BR | Obrigatório; **maior ou igual a zero**; até 2 casas | "Informe o preço." / "O preço não pode ser negativo." |
| Total (R$) | Texto calculado | Somente leitura | — |
| Ação | Botão **Remover** (rótulo acessível "Remover {nome do item}") | — | — |

- **Total da linha** = quantidade × preço, arredondado a 2 casas com *half-up*; **total da venda** = soma dos totais das linhas. O cálculo usa `shared/lib/moeda.js` com inteiros (quantidade em milésimos, preço em centavos), nunca `Number`/`float` (RNF-FE-28), e reproduz a regra do servidor ([RF-BE-007 (RN-04)](../backend/RF-BE-007.md#regras-de-negócio)): `2,5 × 89,90 = 224,75`; `1,5 × 0,05 = 0,08`.
- O total aparece em um bloco fixo ao fim da tabela ("Total da venda: R$ 374,75"), em região `aria-live="polite"` para leitores de tela. É uma **prévia**: depois de salvar, a tela passa a exibir o total devolvido pelo servidor, que é a fonte da verdade.
- Em 360 px, cada linha vira um **cartão** (rótulos visíveis acima dos campos), sem rolagem horizontal da página.
- Ao adicionar o mesmo item duas vezes, cria-se outra linha (permitido pelo backend).
- Valores enviados: quantidade como decimal em *string* (`"2.500"`) e preço como `"89.90"` (RNF-FE-28, RNF-033). **Nenhum total é enviado.**

**Ações do rascunho:** **Salvar rascunho** (`POST`/`PUT`), **Confirmar venda** (salva e abre o modal), **Excluir rascunho** (`ConfirmModal`) e **Cancelar** (volta à lista; com alterações não salvas, pede confirmação). O aviso de saída com alterações não salvas usa `beforeunload` ao fechar a aba ou recarregar; para navegação interna, DEVERIA ser usado o mecanismo do React Router instalado, se suportado pelo tipo de roteador em uso.

### Modal de confirmação

Campos: **Parcelas** (`select`, 1 a 12; padrão 1) e **Primeiro vencimento** (`input type="date"`, padrão = data da venda, **não anterior** à data da venda). Texto informativo: "A venda gerará {n} conta(s) a receber, a primeira com vencimento em {data}." Botões **Confirmar venda** (com estado de carregamento, RNF-FE-25) e **Voltar**. O frontend NÃO calcula nem exibe o valor de cada parcela: depois de confirmar, mostra o que o servidor devolveu (`contasReceber`).

## Detalhe da venda confirmada ou cancelada

Somente leitura: cabeçalho ("Venda nº 128" e selo de status), dados do cliente (nome e documento formatado), data, observação, tabela de itens e total. Blocos adicionais:

- **Contas a receber geradas:** lista (parcela, vencimento, valor) vinda da resposta. Cada linha vira link para `/contas-receber/:id` **somente** para `ADMIN` (o `OPERADOR_COMERCIAL` não acessa esse módulo e vê apenas o resumo, sem link).
- **Histórico:** lista cronológica ("Confirmada por {nome} em {data e hora}", "Cancelada por {nome} em {data e hora}: {motivo}"), com datas no fuso da empresa.
- **Cancelada:** faixa de aviso no topo (`role="status"`): "Venda cancelada em {data} por {nome}. Motivo: {motivo}."
- **Cancelar venda** (somente `CONFIRMADA`): abre modal com a consequência ("As contas a receber em aberto desta venda também serão canceladas. Esta ação não pode ser desfeita."), campo **Motivo** obrigatório (5 a 300 caracteres, com contador) e botões **Cancelar venda** (variante de perigo) e **Voltar**. O foco retorna ao botão de origem ao fechar.

## Comportamentos e mensagens

| Situação (resposta da API) | Comportamento na interface |
| --- | --- |
| `POST`/`PUT` `200`/`201` | "Rascunho salvo." e a tela passa para `/vendas/:id` com os valores do servidor. |
| Confirmação `200` | "Venda nº {numero} confirmada." e exibição do detalhe, com as contas geradas. |
| Cancelamento `200` | "Venda cancelada." e detalhe atualizado. |
| Exclusão de rascunho `204` | "Rascunho excluído." e retorno à lista. |
| `400` `VALIDATION_ERROR` | Cada item de `errors[]` ligado ao seu campo (inclusive `itens[n].quantidade`/`preco`), com foco no primeiro inválido. |
| `422` `CUSTOMER_INVALID` | Erro no campo cliente: "Selecione um cliente ativo." |
| `422` `ITEM_INVALID` | Erro na linha indicada: "Este item está inativo ou não existe mais. Remova-o ou escolha outro." |
| `422` `SALE_WITHOUT_ITEMS` | Alerta: "Adicione ao menos um item para confirmar a venda." |
| `422` `SALE_TOTAL_ZERO` | Alerta: "O total da venda precisa ser maior que zero para gerar a cobrança." |
| `422` `SALE_TOTAL_LIMIT_EXCEEDED` | Alerta: "O total do item ou da venda excede o limite permitido." |
| `422` `SALE_INVALID_STATUS` | Alerta: "Esta venda mudou de situação e a operação não é mais possível." com **Recarregar dados**. |
| `422` `SALE_HAS_PAID_RECEIVABLES` | O modal de cancelamento permanece aberto: "Esta venda possui contas a receber já pagas e não pode ser cancelada. O financeiro precisa estornar os pagamentos antes." |
| `409` `VERSION_CONFLICT` | Alerta com **Recarregar dados** (RNF-FE-29); o que foi digitado só se perde por escolha do usuário. |
| `422` `COMPANY_NOT_ACTIVE` | Alerta para cadastrar ou ativar a empresa, com link para `/empresa`. |
| `404` `SALE_NOT_FOUND` | Página "Venda não encontrada" com link para a lista. |
| `403`, falha de rede, `5xx` | Como em [RF-FE-003](./RF-FE-003.md#comportamentos-e-mensagens); nada digitado é perdido. |

## Critérios de aceite

```gherkin
Cenário: Menu e acesso por perfil
  Dado um ADMIN ou OPERADOR_COMERCIAL
  Então o menu exibe "Vendas"
  E um OPERADOR_FINANCEIRO não vê o item e, ao abrir "/vendas" pela URL, vê "Acesso negado"

Cenário: Lista vazia
  Dado que não há vendas
  Quando abro "/vendas"
  Então vejo "Nenhuma venda registrada. Registre a primeira venda." e o botão "Nova venda"

Cenário: Total calculado em tempo real
  Dado o formulário de nova venda com o cliente "Maria da Silva"
  Quando adiciono "Mouse sem fio" (preço do catálogo "89,90") com quantidade "2,5" e "Formatação de notebook" com quantidade "1" e preço "150,00"
  Então os totais das linhas são "R$ 224,75" e "R$ 150,00"
  E "Total da venda" mostra "R$ 374,75" e muda ao alterar quantidade, preço ou remover uma linha
  E o total é anunciado por região aria-live

Cenário: Arredondamento sem float
  Quando informo quantidade "1,5" e preço "0,05"
  Então o total da linha é "R$ 0,08"

Cenário: Valores enviados como decimais e sem totais
  Quando salvo o rascunho
  Então a requisição envia quantidade "2.500" e precoUnitario "89.90"
  E não envia nenhum campo de total

Cenário: Validações de linha
  Quando informo quantidade "0" ou preço "-1,00"
  Então vejo "Informe uma quantidade maior que zero." ou "O preço não pode ser negativo." na linha e nenhuma requisição é enviada

Cenário: Não é possível confirmar venda sem itens
  Dado um rascunho sem itens
  Quando clico em "Confirmar venda"
  Então vejo "Adicione ao menos um item para confirmar a venda." e o modal de confirmação não abre
  E, se a API responder 422 com code SALE_WITHOUT_ITEMS, o mesmo aviso é exibido

Cenário: Confirmação com parcelas
  Dado um rascunho com total "300,00"
  Quando confirmo com 3 parcelas e primeiro vencimento "10/01/2027"
  Então a requisição envia parcelas 3 e primeiroVencimento "2027-01-10"
  E vejo "Venda nº N confirmada." e as 3 contas geradas (parcela, vencimento e valor) vindas do servidor
  E o formulário passa a somente leitura

Cenário: Primeiro vencimento anterior à venda
  Quando informo um primeiro vencimento anterior à data da venda
  Então vejo o erro no campo e nenhuma requisição é enviada

Cenário: Envio duplicado
  Quando clico duas vezes em "Confirmar venda" ou em "Salvar rascunho"
  Então somente uma requisição é enviada e o botão exibe o estado de carregamento

Cenário: Venda confirmada não é editável
  Dado uma venda confirmada
  Então não há botões de salvar, excluir nem campos editáveis, e há o botão "Cancelar venda"

Cenário: Cancelamento com motivo
  Dado uma venda confirmada
  Quando clico em "Cancelar venda"
  Então o modal explica que as contas em aberto também serão canceladas
  E "Cancelar venda" só envia com motivo de ao menos 5 caracteres
  E ao confirmar a venda aparece como "Cancelada", com faixa mostrando quem, quando e o motivo
  E o histórico lista a confirmação e o cancelamento

Cenário: Venda cancelada permanece consultável
  Dado uma venda cancelada
  Quando filtro a lista por status "Cancelada"
  Então ela aparece com o texto "Cancelada" e abre em modo leitura com todos os seus dados

Cenário: Cancelamento bloqueado por conta paga
  Dado que a API responde 422 com code SALE_HAS_PAID_RECEIVABLES
  Quando confirmo o cancelamento
  Então o modal permanece aberto com a mensagem de negócio clara, sem erro genérico

Cenário: Itens ou cliente que ficaram inativos
  Dado que a API responde 422 com code ITEM_INVALID para a linha 2
  Quando confirmo a venda
  Então a linha 2 exibe a mensagem específica e o foco vai a ela

Cenário: Exclusão de rascunho
  Dado um rascunho
  Quando clico em "Excluir rascunho" e confirmo
  Então vejo "Rascunho excluído." e ele sai da lista

Cenário: Filtros na URL
  Quando filtro por status "Confirmada", cliente "Maria da Silva" e período de 01/12/2026 a 31/12/2026
  Então a lista mostra somente as vendas correspondentes e a URL contém "status=CONFIRMADA", "clienteId", "de=2026-12-01" e "ate=2026-12-31"
  E ao recarregar a página os filtros se mantêm

Cenário: Conflito de versão
  Dado que a API responde 409 com code VERSION_CONFLICT
  Quando salvo
  Então vejo o aviso com "Recarregar dados" e os dados digitados não são perdidos antes da escolha

Cenário: Acessibilidade e responsividade
  Então todos os campos, inclusive os de cada linha de item, têm rótulo visível, os erros são anunciados e o foco vai ao primeiro campo inválido
  E a tela funciona por teclado (adicionar, editar e remover linhas, modais) e em 360 px sem rolagem horizontal da página
```

## Requisitos não funcionais com destaque neste requisito

RNF-FE-01, RNF-FE-03, RNF-FE-04, RNF-FE-16, RNF-FE-20 a RNF-FE-23, RNF-FE-25, RNF-FE-27 a RNF-FE-29, RNF-033, RNF-060, RNF-061, RNF-062.

## Testes previstos

Implementados na fase de testes (RNF-016). Até lá, os critérios de aceite são verificados manualmente no navegador, contra o backend local.

- **Unitários:** `moeda.js` (quantidade × preço, arredondamento *half-up*, soma, conversões *string* ↔ inteiros, sem `float`), *schema* Zod da venda e das linhas, `useUrlFilters` com os filtros de vendas.
- **Componente/integração (Vitest + RTL + MSW):** formulário (total em tempo real, adicionar/remover linhas, erros por linha), modal de confirmação, cancelamento (inclusive `SALE_HAS_PAID_RECEIVABLES` simulado), lista (estados, filtros e URL) e acesso por perfil.
- **Acessibilidade:** `vitest-axe` na lista, no formulário (com itens), no detalhe e nos modais.

## Pontos de atenção ao revisar código gerado por IA

- Total calculado com `Number`/`parseFloat` (erros como `0,1 + 0,2`), ou enviado ao servidor; arredondamento diferente do backend; máscara que impede digitar zero ou aceita negativo.
- Recalcular o total em `useEffect` com *state* duplicado, em vez de derivá-lo dos valores do formulário.
- Biblioteca de decimais ou de tabela editável instalada sem necessidade (RNF-015).
- Linhas sem rótulos acessíveis (todas com o mesmo "Quantidade"), botões "Remover" sem nome do item, tabela que força rolagem horizontal no celular.
- Confirmação e cancelamento sem estado de carregamento; botão **Confirmar** habilitado com a lista de itens vazia sem aviso.
- Venda cancelada indicada só por cor; cancelamento sem motivo ou sem consequências explicadas.
- Campo de empresa ou de número da venda editável; `numero` exibido no rascunho.
- Decisão pelo texto da mensagem em vez do `code`; mensagens técnicas ao usuário; datas em UTC exibidas sem converter para o fuso da empresa.
- Cliente e itens carregados com busca própria, em vez de reutilizar `ClienteSelect` e `ItemCatalogoSelect`.
- Link para contas a receber exibido ao `OPERADOR_COMERCIAL`.

## Extensões opcionais (desafios)

1. Criação rápida de cliente ou item dentro do formulário (modal), mantendo o foco ao voltar.
2. Duplicar uma venda como novo rascunho.
3. Impressão do pedido (CSS de impressão) ou exportação em PDF.

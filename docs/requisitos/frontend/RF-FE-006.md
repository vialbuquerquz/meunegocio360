# RF-FE-006 — Menu de navegação e rodapé

> **Branch:** `feat/rf-fe-006-navegacao-rodape`  
> **Funcionalidade:** F06 — Navegação e Rodapé (somente frontend, sem contrato de API novo)  
> **Dependências:** [RF-FE-001](./RF-FE-001.md) (sessão e `signOut`) e [RF-FE-002](./RF-FE-002.md) (`AppLayout`, guardas, `EmpresaProvider` e perfis de acesso).  
> **Consumido por:** todas as telas autenticadas e a tela de login. Cada RF de módulo ([RF-FE-003](./RF-FE-003.md), [RF-FE-004](./RF-FE-004.md), [RF-FE-005](./RF-FE-005.md) e os futuros) acrescenta o seu item à configuração central do menu definida aqui.  
> **Precedência:** este documento refina a barra de navegação descrita em [RF-FE-002](./RF-FE-002.md). Em caso de divergência sobre menu, barra ou rodapé, prevalece este.

## História de usuário

Como **usuário autenticado**, quero **um menu que mostre só o que meu perfil pode usar, indique onde estou e funcione bem no celular e no teclado**, e **um rodapé discreto que identifique o sistema**, para **me orientar sem esforço e trabalhar com segurança em qualquer tela**.

## Escopo

**Dentro do escopo (obrigatório):**

- **Configuração central do menu** (`app/navigation.js`): lista única de itens (rótulo, rota, perfis), usada pelo menu e por testes. Nenhum componente escreve itens de menu ou perfis diretamente.
- **Barra de navegação** do `AppLayout`: marca, itens por perfil, indicação do item ativo, nome da empresa e **menu da conta** (nome, perfil e **Sair**).
- **Comportamento responsivo**: menu recolhido (hambúrguer) abaixo de 992 px (`lg`) e expandido a partir daí.
- **Acessibilidade de navegação**: *skip link*, marcos semânticos (`header`, `nav`, `main`, `footer`), foco gerenciado na troca de rota e menu operável por teclado.
- **Rodapé** (`AppFooter`, em `shared/ui`): usado no `AppLayout` e na tela de login, sempre ao final da janela (*sticky footer*).
- Cor `footer` (Laranja amarronzado claro `#CDBBAE`) adicionada ao mapa `$theme-colors` em `theme.scss` ([RNF-FE](./RNF-FE.md#21-paleta), RNF-FE-08).

**Fora do escopo:** busca global funcional (o ícone de pesquisa da barra móvel segue apenas visual, como em [RF-FE-002](./RF-FE-002.md)), migalhas de pão (*breadcrumbs*), notificações, alternância de tema claro/escuro, seletor de idioma, páginas de Política de Privacidade e Termos de Uso (o rodapé só ganha esses links quando as páginas existirem), menu lateral e mudança de rotas ou de regras de autorização.

## Dependências introduzidas

Nenhuma biblioteca nova (RNF-015). Usa `react-bootstrap` (`Navbar`, `Nav`, `Dropdown`), React Router (`NavLink`, `useLocation`) e o tema do Bootstrap (RNF-FE-07 a RNF-FE-09). O ícone de usuário, se necessário, é SVG próprio, como o ícone de pesquisa existente.

## Menu por perfil

Fonte única: `navigationItems`. Os perfis vêm de `ACCESS_PROFILES` (`shared/lib/accessProfiles.js`), nunca de texto solto. Itens que o perfil não pode usar **não são exibidos** (nem desabilitados), pois um item inativo sem explicação confunde (RNF-FE-16). A ordem abaixo é a do menu.

| Ordem | Item | Rota | `ADMIN` | `OPERADOR_COMERCIAL` | `OPERADOR_FINANCEIRO` |
| :---: | --- | --- | :---: | :---: | :---: |
| 1 | Início | `/` | ✔ | ✔ | ✔ |
| 2 | Clientes | `/clientes` | ✔ | ✔ | — |
| 3 | Fornecedores | `/fornecedores` | ✔ | — | ✔ |
| 4 | Catálogo | `/catalogo` | ✔ | ✔ | — |
| 5 | Empresa | `/empresa` | ✔ | ✔ | ✔ |

- Os itens dos módulos ainda não implementados só entram na lista quando o respectivo RF for entregue.
- **Evolução para grupos (a partir de [RF-FE-008](./RF-FE-008.md)):** com a chegada dos módulos de vendas e financeiro, o menu passa a ter até 8 itens, que não cabem em 992 px. Por isso `navigationItems` aceita o campo `grupo`, e os itens passam a ser organizados assim (ordem do menu):

| Ordem | Entrada do menu | Itens | `ADMIN` | `OPERADOR_COMERCIAL` | `OPERADOR_FINANCEIRO` |
| :---: | --- | --- | :---: | :---: | :---: |
| 1 | Início | `/` | ✔ | ✔ | ✔ |
| 2 | Dashboard ([RF-FE-011](./RF-FE-011.md)) | `/dashboard` | ✔ | — | — |
| 3 | Vendas ([RF-FE-007](./RF-FE-007.md)) | `/vendas` | ✔ | ✔ | — |
| 4 | **Cadastros** (grupo) | Clientes, Fornecedores, Catálogo | todos | Clientes e Catálogo | Fornecedores |
| 5 | **Financeiro** (grupo) | Contas a receber ([RF-FE-008](./RF-FE-008.md)), Contas a pagar ([RF-FE-009](./RF-FE-009.md)), Fluxo de caixa ([RF-FE-010](./RF-FE-010.md)) | todos | — | todos |
| 6 | Empresa | `/empresa` | ✔ | ✔ | ✔ |

- **Grupo:** é um `NavDropdown` do `react-bootstrap` (botão com `aria-expanded`, teclas de seta e `Esc`), exibido somente se tiver ao menos um item permitido ao perfil; não é link. Fica **ativo** (negrito e barra inferior) quando a rota atual pertence a um de seus itens, e o item correspondente tem `aria-current="page"`. No menu recolhido (< 992 px), o grupo aparece como um **título** com os seus itens listados abaixo, sem dropdown aninhado. A configuração central continua sendo a única fonte (RNF-FE-01).
- **Sem empresa ativa** ([RF-FE-002](./RF-FE-002.md#comportamento-das-guardas)): o `ADMIN` vê um único item, **Cadastrar empresa** (`/empresa/cadastro`); os demais perfis não veem itens de navegação. Nenhum link do menu pode levar a um redirecionamento automático.
- **Item ativo:** o `NavLink` do React Router define `aria-current="page"`. Rotas filhas mantêm o pai ativo (`/clientes/novo` ativa **Clientes**); **Início** usa `end`. O estado ativo NÃO DEVE depender só de cor (RNF-060): usa **negrito e barra inferior de 3 px** em Preto, vinda do tema.
- Rótulos dos perfis exibidos ao usuário: "Administrador", "Operador comercial" e "Operador financeiro", em constante única de `shared/lib`.

## Barra de navegação

Cores e tipografia seguem [RNF-FE §2](./RNF-FE.md#2-estilos-e-identidade-visual): barra Laranja, texto e links em Preto, sem `navbar-dark` nem `text-white`; marca em logotipo branco sobre fundo Preto.

### Tela larga (≥ 992 px)

Da esquerda para a direita: **marca** (link para `/`), **itens do menu**, e, alinhados à direita, o **nome da empresa** (nome fantasia ou, se não houver, razão social) e o **menu da conta**.

O nome da empresa é truncado com reticências em largura máxima definida no tema (sem quebrar a barra); o nome completo aparece dentro do menu da conta. O **menu da conta** é um `Dropdown` cujo botão mostra o primeiro nome do usuário e tem nome acessível "Menu da conta de {nome}". Ao abrir, exibe, como texto: nome completo, perfil e empresa; em seguida o botão **Sair**.

### Tela estreita (< 992 px)

A barra mostra, em uma linha: **hambúrguer** (esquerda), **marca centralizada** e **ícone visual de pesquisa** (direita, `aria-hidden`, fora da ordem de foco, sem aparência de botão). O hambúrguer abre o painel de navegação com: itens do menu (um por linha, alvo de 44 px), uma linha separadora e o bloco da conta (empresa, nome, perfil e botão **Sair** em largura total), sem `Dropdown` aninhado.

### Comportamento do menu recolhido

| Gatilho | Resultado |
| --- | --- |
| Toque no hambúrguer | Alterna o painel; `aria-expanded` e `aria-controls` refletem o estado. |
| Seleção de um item ou mudança de rota | O painel fecha e a página volta ao topo. |
| `Esc` com o painel aberto | O painel fecha e o foco retorna ao hambúrguer. |
| Redimensionar para ≥ 992 px | O painel é redefinido (sem estado "aberto" preso). |
| Toque fora do painel | O painel fecha. |

O estado aberto/fechado fica em `useState` do layout (controlado via `expanded` do `Navbar`), sem manipular o DOM direto (RNF-FE-09). A animação respeita `prefers-reduced-motion` (RNF-FE-26).

### Sair

O botão exibe "Saindo..." e fica desabilitado enquanto a sessão é encerrada (RNF-FE-25). Em qualquer resultado o usuário vai a `/login`; se o encerramento no servidor falhar, a tela de login exibe o aviso já previsto em [RF-FE-001](./RF-FE-001.md). Não há modal de confirmação (a ação é reversível: basta entrar de novo).

## Estrutura da página, foco e leitores de tela

1. **Marcos:** `<header>` envolve a barra (`<nav aria-label="Navegação principal">`); o `AppLayout` renderiza **um único** `<main id="conteudo-principal" tabIndex="-1">` ao redor do `Outlet`; `<footer>` fecha a página. As páginas **deixam de renderizar o próprio `<main>`** (RNF-FE-24 exige um `main` e um `h1` por tela) e passam a usar `<div className="container …">`/`<section>`.
2. **Skip link:** primeiro elemento focável da página, "Ir para o conteúdo principal", visível apenas ao receber foco (`visually-hidden-focusable`), com foco e contraste conforme RNF-FE-23; leva o foco a `#conteudo-principal`.
3. **Troca de rota:** após navegar para **outro caminho** (`pathname`), o foco vai ao `main` e a rolagem vai ao topo, para que leitores de tela anunciem a nova tela e usuários de teclado não fiquem presos no menu. Mudança apenas na *query string* (busca, filtros e paginação, RNF-FE-27) **NÃO** move o foco nem a rolagem. Na primeira carga da página o foco não é movido.
4. **Barra não fixa:** a barra rola com a página (não usa `sticky-top`), para não obscurecer o elemento focado (WCAG 2.2, critério 2.4.11) nem consumir altura útil em 360 px. Eventual fixação exigirá `scroll-padding-top` no tema.
5. **Marca:** o `Navbar.Brand` tem `aria-label="MeuNegocio360 — início"`; a imagem usa `alt=""` quando o link já tem nome acessível, com `width` e `height` explícitos para evitar deslocamento de layout. A variante móvel e a de tela larga NÃO DEVEM coexistir na árvore de acessibilidade (a oculta usa `d-none`).
6. **Carregamento:** o `AppLayout` continua carregado sob demanda (`React.lazy`, RNF-FE-05); o menu só é renderizado depois de sessão e empresa resolvidas ([RF-FE-002](./RF-FE-002.md#comportamento-das-guardas)), sem *flash* de itens que mudam.

## Rodapé

Componente `AppFooter` (`shared/ui`), `<footer>` com `bg-footer` (Laranja amarronzado claro `#CDBBAE`), texto no Cinza do tema (`text-body-secondary`, contraste 5,5:1, RNF-FE §2.2) e links em Preto sublinhados. Não importa nada de `features/` (RNF-FE-01).

| Elemento | Conteúdo |
| --- | --- |
| Identificação | "MeuNegocio360" e a frase "Gestão simples para o seu negócio." |
| Direitos | "© {ano} MeuNegocio360", com o ano obtido de `new Date().getFullYear()` (nunca escrito fixo). |
| **Voltar ao topo** | Botão (`<button>`) que rola ao topo (respeitando `prefers-reduced-motion`) e leva o foco ao link da marca. |

- **Onde aparece:** em todas as telas do `AppLayout` (inclusive "Acesso negado", "Aguardando o cadastro da empresa", 404 e páginas de erro) e na tela de login. **Não** aparece nas telas transitórias de carregamento e de restauração de sessão.
- **Posição:** *sticky footer*. O contêiner do layout é uma coluna `min-vh-100` (flexbox) em que o `main` cresce (`flex-grow-1`), de modo que o rodapé fica no fim da janela quando o conteúdo é curto e abaixo do conteúdo quando é longo. A tela de login e as páginas de estado passam a ocupar apenas o espaço do `main`, em vez de `min-height: 100svh` próprio (`auth-shell`), para que o rodapé não fique escondido abaixo da dobra.
- **Conteúdo estático:** sem requisições, sem dados da API e sem links mortos. O rodapé NÃO DEVE carregar recursos de terceiros (RNF-025).
- **Responsivo:** em 360 px, os blocos empilham e centralizam; a partir de `md`, identificação à esquerda e direitos/"Voltar ao topo" à direita (grade do Bootstrap, RNF-FE-26).

## Critérios de aceite

```gherkin
Cenário: Menu por perfil
  Dado um OPERADOR_FINANCEIRO com a empresa ativa
  Então, antes dos grupos de RF-FE-008, o menu mostra Início, Fornecedores e Empresa, nessa ordem, sem Clientes nem Catálogo
  E, com os grupos, mostra Início, o grupo "Cadastros" (somente Fornecedores), o grupo "Financeiro" (Contas a receber, Contas a pagar e Fluxo de caixa) e Empresa
  E um ADMIN vê todos os itens da tabela de perfis

Cenário: Grupos do menu
  Dado um OPERADOR_COMERCIAL
  Então o menu mostra Início, Vendas, o grupo "Cadastros" (Clientes e Catálogo) e Empresa, e não mostra o grupo "Financeiro" nem Dashboard
  E ao abrir "/contas-receber/12" por um ADMIN o grupo "Financeiro" aparece ativo e "Contas a receber" tem aria-current="page"
  E em 360 px os grupos aparecem como títulos com os itens abaixo, sem dropdown aninhado

Cenário: Item ativo indicado sem depender de cor
  Dado que estou em "/clientes/novo"
  Então o item "Clientes" tem aria-current="page", texto em negrito e barra inferior
  E o item "Início" não aparece como ativo

Cenário: Sem empresa ativa
  Dado que não existe empresa ativa
  Quando um ADMIN entra no sistema
  Então o menu mostra apenas "Cadastrar empresa" e o menu da conta
  E um OPERADOR_COMERCIAL vê apenas o menu da conta, sem itens de navegação
  E nenhum item leva a um redirecionamento automático

Cenário: Menu da conta em tela larga
  Dado um ADMIN em tela de 1280 px
  Quando ativo o botão "Menu da conta de {nome}"
  Então vejo nome completo, "Administrador", o nome da empresa e o botão "Sair"
  E Esc fecha o menu e devolve o foco ao botão

Cenário: Nome de empresa longo
  Dado uma empresa com nome fantasia de 150 caracteres
  Então a barra não quebra nem cria rolagem horizontal
  E o nome completo está disponível no menu da conta

Cenário: Menu recolhido em celular
  Dado uma tela de 360 px
  Então vejo hambúrguer, marca centralizada e ícone de pesquisa, e os itens do menu ficam ocultos
  E ao abrir o menu o hambúrguer tem aria-expanded="true" e vejo os itens, a empresa, o nome, o perfil e "Sair"

Cenário: Menu fecha ao navegar
  Dado o menu aberto em 360 px
  Quando seleciono "Clientes"
  Então a tela de clientes abre, o menu fecha e a página está no topo

Cenário: Esc e redimensionamento
  Dado o menu aberto em 360 px
  Quando pressiono Esc
  Então o menu fecha e o foco volta ao hambúrguer
  E ao ampliar a janela para 1280 px o menu aparece expandido, sem estado preso

Cenário: Ícone de pesquisa apenas visual
  Dado uma tela de 360 px
  Então o ícone de pesquisa não recebe foco, não é anunciado e não executa busca

Cenário: Skip link
  Quando pressiono Tab pela primeira vez em qualquer tela autenticada
  Então o foco vai ao link "Ir para o conteúdo principal", que fica visível
  E ao ativá-lo o foco vai ao conteúdo principal, pulando a barra de navegação

Cenário: Foco na troca de rota
  Quando navego de "/" para "/clientes"
  Então o foco vai ao conteúdo principal e o título do documento é "Clientes | MeuNegocio360"
  E ao apenas buscar ou filtrar em "/clientes" (mudando só a query string) o foco e a rolagem não mudam

Cenário: Estrutura semântica
  Então cada tela tem exatamente um header, um nav "Navegação principal", um main, um footer e um h1

Cenário: Teclado completo
  Então todos os itens, o menu da conta, o hambúrguer e o "Voltar ao topo" são alcançáveis por Tab em ordem lógica
  E têm foco visível com contraste mínimo de 3:1 e alvos de pelo menos 44×44 px

Cenário: Sair
  Quando clico em "Sair"
  Então o botão mostra "Saindo..." e fica desabilitado
  E sou levado a "/login" com a sessão encerrada
  E clicar duas vezes não gera duas requisições

Cenário: Rodapé presente e no fim da janela
  Dado uma página com pouco conteúdo, como "Acesso negado", em 1280×800
  Então o rodapé aparece colado ao fim da janela, sem espaço vazio abaixo dele
  E em uma lista longa o rodapé aparece somente após o fim do conteúdo

Cenário: Rodapé na tela de login
  Quando abro "/login" sem sessão
  Então vejo o formulário e, ao fim da janela, o rodapé com "© {ano atual} MeuNegocio360"
  E o cartão de login permanece centralizado no espaço restante

Cenário: Rodapé ausente em telas transitórias
  Quando a aplicação mostra "Verificando sua sessão..."
  Então não há rodapé

Cenário: Voltar ao topo
  Dado uma lista longa rolada até o fim
  Quando ativo "Voltar ao topo"
  Então a página volta ao topo e o foco vai ao link da marca
  E com prefers-reduced-motion ativo a rolagem é instantânea

Cenário: Contraste e tema
  Então o texto do rodapé (Cinza sobre #CDBBAE) e os links (Preto) atendem a 4,5:1
  E a cor do rodapé vem de bg-footer, definida em theme.scss, sem cores escritas em componentes

Cenário: Responsividade
  Quando acesso qualquer tela em 360 px de largura
  Então barra e rodapé não geram rolagem horizontal e o conteúdo dos blocos do rodapé empilha e centraliza
```

## Requisitos não funcionais com destaque neste requisito

RNF-FE-01, RNF-FE-05, RNF-FE-07 a RNF-FE-09, RNF-FE-13, RNF-FE-16, RNF-FE-23 a RNF-FE-26, RNF-060, RNF-061, RNF-025.

## Testes previstos

Implementados na fase de testes (RNF-016). Até lá, os critérios de aceite são verificados manualmente no navegador (360, 768 e 1280 px), por teclado e com leitor de tela, e o resultado registrado no PR.

- **Unitários:** filtro de `navigationItems` por perfil e por estado da empresa (com e sem empresa ativa).
- **Componente/integração (Vitest + RTL + MSW):** menu por perfil, item ativo (`aria-current`), abrir/fechar o menu recolhido (item, `Esc`, mudança de rota), menu da conta, `Sair`, foco ao trocar de rota *versus* mudança só de query string, skip link e `AppFooter` (ano atual e "Voltar ao topo").
- **Acessibilidade:** `vitest-axe` no `AppLayout` (aberto e recolhido) e na tela de login com rodapé, sem violações.

## Pontos de atenção ao revisar código gerado por IA

- Itens de menu e perfis escritos em mais de um lugar, em vez de `navigationItems` e `ACCESS_PROFILES`; menu que só esconde o item sem manter a guarda de rota (a guarda e o backend continuam obrigatórios).
- `navbar-dark`, `text-white` ou texto Creme sobre o Laranja; Laranja como cor de texto sobre Creme; cores e tamanhos em `style` inline ou fora do tema (RNF-FE-08).
- JavaScript do Bootstrap manipulando o DOM (`data-bs-toggle`, `bootstrap.Collapse`) em vez do `react-bootstrap` (RNF-FE-09).
- Menu recolhido que permanece aberto depois de navegar, não fecha com `Esc` ou deixa o foco "perdido" no `body`.
- Foco movido para o `main` a cada alteração de *query string*, o que tira o foco do campo de busca enquanto o usuário digita (RNF-FE-27).
- Vários `<main>` na página (um no layout e outro nas páginas) ou `h1` duplicado; faltar `tabIndex="-1"` no `main`, impedindo que ele receba o foco.
- Item ativo indicado só por cor; `aria-label` genérico ("Menu") em vez de nomes que identifiquem a finalidade; ícone de pesquisa focável ou parecido com botão.
- Páginas de erro, 404 e login com `min-height: 100svh` (`auth-shell`) dentro do layout, escondendo o rodapé abaixo da dobra.
- Ano do rodapé escrito fixo; links mortos (Termos, Privacidade) "para já deixar pronto"; fontes ou ícones de CDN de terceiros (RNF-025, RNF-FE-31).
- `AppFooter` importando de `features/` ou lendo dados da API (RNF-FE-01); instalar biblioteca de ícones ou de menu (RNF-015).
- Dois pares marca/menu (móvel e desktop) ambos visíveis a leitores de tela, duplicando links.

## Extensões opcionais (desafios)

1. Busca global funcional no lugar do ícone visual, com atalho de teclado (por exemplo, `/`) e resultados agrupados por módulo.
2. Migalhas de pão (*breadcrumbs*) nas telas de formulário (`Clientes › Novo cliente`).
3. Links de Política de Privacidade e Termos de Uso no rodapé, quando as páginas existirem (RNF-025).
4. Alternância de tema claro/escuro com `prefers-color-scheme`, mantendo o contraste AA.

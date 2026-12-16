<!--
Sync Impact Report
- Version change: 1.0.0 → 1.0.1 (PATCH: redação)
- Princípios modificados: I, IV, V, VI e VII deixam de repetir as regras de comportamento do
  `AGENTS.md` e passam a citá-las pelo número; fica só o que é próprio de spec, plano e tasks.
- Seções modificadas: Fluxo de desenvolvimento (push e merge citam a regra 10 do `AGENTS.md`).
- Localização: o arquivo fica na raiz do repositório; `.specify/memory/constitution.md` é link
  simbólico para ele.
- Templates dependentes: os do Spec Kit leem `.specify/memory/constitution.md`; nenhum alterado.
- TODOs pendentes: nenhum
-->

# Constitution do MeuNegocio360

Esta constitution **não repete** as regras do projeto: ela fixa os princípios inegociáveis e aponta
para as fontes. As regras de comportamento do [`AGENTS.md`](./AGENTS.md) valem integralmente em
todas as etapas do Spec Kit e são citadas abaixo pelo número (AGENTS 1 a 10). Em caso de divergência, valem os documentos citados, nesta ordem:
o requisito em andamento (`docs/requisitos/{backend,frontend}/RF-XX-NNN.md`),
[`GERAIS.md`](./docs/requisitos/GERAIS.md), [`RNF-BE.md`](./docs/requisitos/backend/RNF-BE.md) ou
[`RNF-FE.md`](./docs/requisitos/frontend/RNF-FE.md), o [`README.md`](./README.md) e o
[`AGENTS.md`](./AGENTS.md).

## Core Principles

### I. O requisito é a fonte única

Toda spec parte de um arquivo `RF-XX-NNN.md` (AGENTS 1). O que está em "Fora do escopo" NÃO entra
na spec, no plano nem nas tarefas (AGENTS 4). Lacuna ou conflito vira
`[NEEDS CLARIFICATION: ...]` na spec e pergunta para uma pessoa (AGENTS 3). Decisões sobre
requisitos ainda não implementados não são tomadas antecipadamente.

### II. Camadas e *package by feature*

Backend: `api → application → domain`, com `infra` implementando as portas do domínio (RNF-010,
RNF-011 e [RNF-BE, seção 1](./docs/requisitos/backend/RNF-BE.md#1-arquitetura)). Uma feature não
acessa o repositório nem as entidades de outra: usa a interface pública exposta no `modulo.py` dela.
Frontend: a estrutura de [RNF-FE, seção 1](./docs/requisitos/frontend/RNF-FE.md#1-arquitetura).
Siga os padrões das features já existentes antes de criar um novo.

### III. Contrato de API explícito

OpenAPI gerado pelo FastAPI com exemplos de sucesso e de erro (RNF-030); erros em problem+json,
JSON em camelCase e paginação conforme
[RNF-BE, seção 2](./docs/requisitos/backend/RNF-BE.md#2-convenções-da-api-rest); datas em ISO 8601
UTC e dinheiro como decimal em texto, nunca `float` (RNF-033). Mudança incompatível exige `/api/v2`
(RNF-032).

### IV. Segurança e privacidade (inegociável)

Todo plano cobre: negação por padrão (RNF-021), validação de toda entrada no servidor (RNF-020),
erros sem detalhes internos (RNF-024) e LGPD (RNF-025). Segredos seguem AGENTS 7.

### V. Dependências mínimas

O plano só usa as bibliotecas de "Dependências introduzidas" do requisito (AGENTS 5) e nenhuma
API não confirmada na versão instalada (AGENTS 6).

### VI. Testes na fase de testes

Até a fase de testes (AGENTS 9), `tasks.md` NÃO inclui tarefas de testes automatizados: os
critérios de aceite são verificados manualmente (Swagger UI e navegador) e registrados no PR
(GERAIS 3.6).

### VII. Simplicidade e qualidade verificável

Código limpo, sem código comentado nem morto (RNF-012). Cada fase de `tasks.md` só é commitada
com as verificações de qualidade do
[README, seção 6.2](./README.md#62-fluxo-de-desenvolvimento-assistido-por-ia) passando (AGENTS 8).

## Restrições de stack

A stack é a do [README, seção 3](./README.md#3-stack-tecnológica): backend Python, FastAPI,
Pydantic v2, SQLAlchemy 2 e Alembic sobre PostgreSQL, gerenciado com `uv`; frontend React com Vite.
Migrations aplicadas nunca são editadas (RNF-BE-20): cria-se uma nova revisão.

## Fluxo de desenvolvimento

Uma branch e um PR por requisito (GERAIS 2.3, README 6.3), com o nome do campo **Branch** do
requisito, salvo decisão explícita da pessoa. Commits em Conventional Commits, em inglês e no
imperativo, citando o ID do requisito (`feat(venda): add sales draft endpoint [RF-BE-007]`).
Push e merge são da pessoa (AGENTS 10). O PR registra o uso de IA e a verificação de cada critério
de aceite (README 6.3).

## Governance

Esta constitution prevalece sobre os templates do Spec Kit; os documentos citados no topo
prevalecem sobre ela. Toda alteração é feita por PR, com o *Sync Impact Report* atualizado e a
versão incrementada (MAJOR: princípio removido ou redefinido; MINOR: princípio ou seção nova;
PATCH: redação). Revisões de PR verificam a conformidade com os princípios acima.

**Version**: 1.0.1 | **Ratified**: 2026-12-15 | **Last Amended**: 2026-12-15

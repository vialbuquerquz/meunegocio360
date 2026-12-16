<!--
Sync Impact Report
- Version change: (template) → 1.0.0 (MAJOR: primeira versão)
- Princípios definidos: I a VII (abaixo).
- Seções adicionadas: Restrições de stack; Fluxo de desenvolvimento; Governance.
- Localização: o arquivo fica na raiz do repositório; `.specify/memory/constitution.md` é link
  simbólico para ele.
- Templates dependentes: os do Spec Kit leem `.specify/memory/constitution.md`; nenhum alterado.
- TODOs pendentes: nenhum
-->

# Constitution do MeuNegocio360

Esta constitution **não repete** as regras do projeto: ela fixa os princípios inegociáveis e aponta
para as fontes. Em caso de divergência, valem os documentos citados, nesta ordem:
o requisito em andamento (`docs/requisitos/{backend,frontend}/RF-XX-NNN.md`),
[`GERAIS.md`](./docs/requisitos/GERAIS.md), [`RNF-BE.md`](./docs/requisitos/backend/RNF-BE.md) ou
[`RNF-FE.md`](./docs/requisitos/frontend/RNF-FE.md), o [`README.md`](./README.md) e o
[`AGENTS.md`](./AGENTS.md).

## Core Principles

### I. O requisito é a fonte única

Toda spec parte de um arquivo `RF-XX-NNN.md` lido por inteiro, junto com os RNFs que ele destaca.
O escopo é o da seção "Escopo"; o que está em "Fora do escopo" NÃO entra na spec, no plano nem nas
tarefas. Onde o requisito for omisso ou conflitar com outro documento ou com o código, a spec marca
`[NEEDS CLARIFICATION: ...]` e a dúvida vai para uma pessoa: nada é presumido. Decisões sobre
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

Negado por padrão (RNF-021); toda entrada validada no servidor (RNF-020); erros sem detalhes
internos (RNF-024); LGPD (RNF-025). Segredos só em variáveis de ambiente: nunca no código, em
arquivos versionados, em logs ou em prompts (RNF-005, RNF-022). O `.env` não é lido nem versionado.

### V. Dependências mínimas

Só entram as bibliotecas listadas em "Dependências introduzidas" do requisito em andamento
(RNF-015), com a versão do `pyproject.toml`/`uv.lock`/`package.json`. Nenhuma API de biblioteca é
inventada: na dúvida, consulta-se a documentação da versão instalada.

### VI. Testes na fase de testes

Testes automatizados só são exigidos a partir da fase de testes do curso (RNF-016, GERAIS 3.6).
Até lá, `tasks.md` NÃO inclui tarefas de testes automatizados; os critérios de aceite são
verificados manualmente (Swagger UI e navegador) e o resultado vai para a descrição do PR.

### VII. Simplicidade e qualidade verificável

Faça só o que o requisito pede: sem funcionalidades, refatorações ou arquivos extras. Código limpo,
sem código comentado nem morto (RNF-012). Antes de cada commit passam as verificações do
[README, seção 6.2](./README.md#62-fluxo-de-desenvolvimento-assistido-por-ia):
`uv run ruff format --check && uv run ruff check` (backend) e `npm run lint && npm run build`
(frontend), com as regras do `pyproject.toml` e do `eslint.config.js` como fonte única.

## Restrições de stack

A stack é a do [README, seção 3](./README.md#3-stack-tecnológica): backend Python, FastAPI,
Pydantic v2, SQLAlchemy 2 e Alembic sobre PostgreSQL, gerenciado com `uv`; frontend React com Vite.
Migrations aplicadas nunca são editadas (RNF-BE-20): cria-se uma nova revisão.

## Fluxo de desenvolvimento

Uma branch e um PR por requisito (GERAIS 2.3, README 6.3), com o nome do campo **Branch** do
requisito, salvo decisão explícita da pessoa. Commits em Conventional Commits, em inglês e no
imperativo, citando o ID do requisito (`feat(venda): add sales draft endpoint [RF-BE-007]`).
O agente nunca faz `git push` nem merge: isso é da pessoa. O PR registra o uso de IA (o que foi
aceito, ajustado ou rejeitado) e a verificação de cada critério de aceite.

## Governance

Esta constitution prevalece sobre os templates do Spec Kit; os documentos citados no topo
prevalecem sobre ela. Toda alteração é feita por PR, com o *Sync Impact Report* atualizado e a
versão incrementada (MAJOR: princípio removido ou redefinido; MINOR: princípio ou seção nova;
PATCH: redação). Revisões de PR verificam a conformidade com os princípios acima.

**Version**: 1.0.0 | **Ratified**: 2026-12-15 | **Last Amended**: 2026-12-15

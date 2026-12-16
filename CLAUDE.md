# CLAUDE.md — MeuNegocio360

@AGENTS.md

As regras acima (fontes de informação e regras de comportamento 1 a 10) valem para o Claude Code
sem exceção. Este arquivo **não as repete**: acrescenta só o que é próprio do Claude Code e o que
se aprende trabalhando no código. Projeto de estudo: converse em português; identificadores seguem
RNF-012.

## Antes de começar

- **Requisito inteiro, do começo ao fim:** use `/rf-sdd RF-XX-NNN` (README 6.4). O Spec Kit segue a
  [`constitution.md`](./constitution.md), que só se aplica a spec, plano e tasks; não a duplique
  aqui.
- **Tarefa pontual** (ajuste, correção, dúvida): siga AGENTS 1 a 3 direto. Se o pedido da pessoa
  contrariar o requisito ou o README (por exemplo, juntar backend e frontend na mesma branch), vale
  o pedido; registre a exceção na entrega.
- **Arquivos que nunca entram em commit:** `testes-*.pdf` da raiz (relatórios pessoais),
  `sdd-session-mentor/`, `.claude/settings.local.json` e qualquer `.env*` exceto `.env.example`.
  Adicione arquivos pelo nome, nunca com `git add -A`.

## Backend (`meunegocio360-core`): onde copiar cada padrão

Antes de escrever, leia a feature mais parecida e reproduza a forma. Os pontos abaixo não estão
nos RNFs e costumam ser esquecidos:

- **Feature completa de referência:** `catalogo/` (CRUD, filtros, paginação, situação) e `venda/`
  (agregado com itens, máquina de estados, numeração e auditoria).
- **`modulo.py`** é a interface pública da feature: `configurar_<feature>()` monta o contexto em
  `app.state`, registra as traduções de erro e o router, e é chamado em `main.py`. Tag nova do
  OpenAPI entra em `openapi_tags` do `main.py`.
- **Erros de negócio:** subclasse de `ErroDeNegocio` em `domain/erros.py` e tradução para
  problem+json em `api/problemas.py` com `registrar_traducao` (`shared/erros.py`). Exemplos de erro
  no OpenAPI vêm de `exemplo_de_erro` (`shared/documentacao.py`).
- **Ler dados de outra feature (RNF-BE-05):** a dona expõe uma consulta só de leitura em
  `application/consulta_publica.py`, publicada no `modulo.py` dela; quem consome declara um
  `Protocol` em `application/comum.py`, e o `main.py` liga os dois. Bloqueio de exclusão por vínculo
  usa `registrar_verificador_de_vinculo` do módulo dono. Modelo: `venda` com `cliente`/`catalogo`.
- **Transação:** um caso de uso = um `with uow:` terminando em `uow.commit()`; o `commit` traduz
  `StaleDataError` em `409 VERSION_CONFLICT` e violações de constraint pelo nome.
- **Dinheiro e quantidades:** `shared/valores.py` (`decimal_monetario`, `formatar_monetario`,
  `arredondar_monetario`). Instantes saem em UTC com `Z`.
- **Migration nova:** próximo número em `migrations/versions/NNNN_*.py`, nomes de constraint com
  `op.f(...)` iguais aos do `infra/orm.py`, e o `import` do novo `infra/orm.py` em
  `migrations/env.py` (sem ele o `alembic check` não enxerga as tabelas).

## Verificar sem testes automatizados

Testes automatizados ficam para a fase de testes (AGENTS 9). Para cumprir AGENTS 8:

1. `uv run ruff format --check && uv run ruff check` em `meunegocio360-core`. O hook de
   `.claude/settings.json` já aplica o Ruff em cada `.py` editado e devolve o que sobrar.
2. **A API do Docker não recarrega o código:** depois de mudar o backend, rode
   `docker compose up -d --build core-api`. As migrations pendentes são aplicadas na subida
   (confira com `docker compose logs core-api`), e `uv run alembic check` em `meunegocio360-core`
   deve responder "No new upgrade operations detected".
3. Swagger em `http://localhost:8080/swagger-ui.html`. Usuários de desenvolvimento (só com
   `APP_ENV=dev`): `admin@`, `usuario@` (OPERADOR_COMERCIAL) e `financeiro@meunegocio360.com.br`,
   com as senhas das variáveis `SEED_*` do `.env`. Você não lê o `.env` (AGENTS 7): para testes que
   exigem login, entregue os passos e payloads para a pessoa rodar (Thunder Client ou Swagger).
4. Sem Docker, dá para importar `create_app` com uma `Configuracao` de teste e conferir o OpenAPI.
   O `TestClient` exige `httpx2`, que **não** é dependência do projeto: use
   `uv run --with httpx2` num script fora do repositório, nunca `uv add`.
5. Frontend: `npm run lint && npm run build` em `meunegocio360-js`.

Na entrega, diga quais critérios de aceite foram verificados, como, e quais ficaram para a pessoa.

## Git

Commits em Conventional Commits, **em inglês** e no imperativo, com o ID do requisito no fim do
assunto: `feat(venda): add sales draft endpoint [RF-BE-007]`. O README 6.3 não fixa o idioma;
neste fork os commits passaram a ser em inglês a partir do RF-FE-005 (os anteriores estão em
português e não são reescritos). Push e merge seguem AGENTS 10.

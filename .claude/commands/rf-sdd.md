---
description: Lê um requisito (RF-BE-NNN ou RF-FE-NNN), cria a branch do requisito e roda o workflow Spec Kit req-to-code até os commits (sem push)
argument-hint: <ID do requisito, ex. RF-BE-008>
---

Requisito: $ARGUMENTS

0. **Retomar, se já existir execução.** Antes de tudo, procure uma execução deste requisito: `grep -l '"$ARGUMENTS"' .specify/workflows/runs/*/inputs.json`. Para cada execução encontrada, leia o `state.json` da mesma pasta (ou rode `specify workflow status <run_id>`).
   - Status `paused` ou `failed`: **não recomece**. Troque para a branch do requisito, se não estiver nela, e me diga em que passo a execução parou. Depois siga direto para o passo 6 (portões) ou para o 7 (falhas) com esse `run_id`.
   - Status `completed`: me avise que o requisito já foi processado e pergunte se devo começar uma execução nova.
   - Nenhuma execução encontrada: siga do passo 1.

1. **Pré-checagem.** Confirme que o working tree está limpo (`git status --porcelain` sem arquivos modificados ou no stage; arquivos não versionados que não são do projeto, como PDFs soltos na raiz, não impedem). Se houver mudanças, pare e me avise. Não faça stash por conta própria.

2. **Localizar o requisito.** O arquivo é `docs/requisitos/backend/$ARGUMENTS.md` (RF-BE) ou `docs/requisitos/frontend/$ARGUMENTS.md` (RF-FE). Se não existir, pare e me avise. Leia-o por inteiro e confira a seção "Depende de": se algum requisito de que ele depende ainda não estiver implementado no código, me avise antes de seguir. Não tome decisões sobre requisitos ainda não implementados.

3. **Branch.** Use o nome do campo **Branch** do requisito (GERAIS 2.3). Se eu já estiver numa branch que não seja a `main`, pergunte se devo usar a atual (por exemplo, quando backend e frontend do mesmo número vão na mesma branch) ou criar a do requisito a partir da `main` atualizada. Crie com `git switch -c <branch>`.

4. **Rodar o workflow** em segundo plano, porque o implement pode levar bem mais de 10 minutos:
   ```
   ANTHROPIC_MODEL=opus specify workflow run .specify/workflows/req-to-code.yml -i doc=<caminho do requisito> -i requisito=$ARGUMENTS -i model_implement=sonnet --json
   ```
   O Opus faz specify, clarify, plan, tasks e analyze. O implement roda com o modelo de `model_implement`. Guarde o `run_id` e use o mesmo `ANTHROPIC_MODEL=opus` no `resume`.

5. **Acompanhar.** Enquanto roda, não edite os arquivos da feature em `specs/`.

6. **Portões.** Se o status vier `paused`, veja o `current_step_id`:
   - `responder-perguntas`: leia o `QUESTIONS.md` da pasta da feature e me faça as perguntas no chat, com o contexto e as opções sugeridas de cada uma. Grave cada resposta minha, com as minhas palavras, na linha "Resposta:" da pergunta. Se eu não souber responder alguma, escreva "Resposta: decidir com o professor" e anote a dúvida para a descrição do PR. Só retome depois de todas respondidas.
   - `review-spec`: me mostre um resumo do spec.md e espere a minha aprovação.

   Retome com `ANTHROPIC_MODEL=opus specify workflow resume <run_id> --json`. Nunca responda uma pergunta nem aprove um portão sozinho.

7. **Falhas.** Se vier `failed`, mostre o fim de `.specify/workflows/runs/<run_id>/log.jsonl`, proponha a correção e pergunte antes de rodar o resume.

8. **Fechamento.** Quando vier `completed`, mostre `git log --oneline main..HEAD` e o resultado das verificações de qualidade. Liste os critérios de aceite do requisito que ainda precisam de verificação manual (Swagger UI e navegador), para o registro no PR. **Não faça push.**

#!/usr/bin/env bash
# Hook PostToolUse (Edit|Write|MultiEdit): aplica o Ruff no arquivo .py do backend que o Claude
# acabou de editar.
# 1. corrige o que o Ruff corrige sozinho (ordem dos imports e afins) e formata o arquivo;
# 2. se sobrar aviso, devolve a lista ao Claude (saída 2) para ele corrigir no mesmo passo.
# Usa o Ruff e as regras do pyproject.toml do serviço (meunegocio360-core), fonte única da
# configuração (constitution, princípio VII).

arquivo=$(python3 -c 'import json, sys; print(json.load(sys.stdin).get("tool_input", {}).get("file_path", ""))')

case "$arquivo" in
  *.py) ;;
  *) exit 0 ;;
esac
[ -f "$arquivo" ] || exit 0

raiz="${CLAUDE_PROJECT_DIR:-$(pwd)}"
servico="$raiz/meunegocio360-core"
case "$(realpath "$arquivo")" in
  "$servico"/*) ;;
  *) exit 0 ;;
esac

if ! command -v uv >/dev/null 2>&1; then
  echo "hook do Ruff: uv não encontrado (README, Primeiros passos); arquivo não verificado." >&2
  exit 0
fi
ruff=(uv run --quiet --directory "$servico" ruff)

# F401 (import sem uso) é removido aqui também: quem edita em dois passos adiciona o import junto
# com o código que o usa.
"${ruff[@]}" check --fix --quiet "$arquivo" >/dev/null 2>&1
"${ruff[@]}" format --quiet "$arquivo" >/dev/null 2>&1

if ! avisos=$("${ruff[@]}" check --output-format concise --quiet "$arquivo" 2>&1); then
  {
    echo "Ruff: o arquivo foi formatado, mas restam avisos que precisam de correção manual:"
    echo "$avisos"
  } >&2
  exit 2
fi
exit 0

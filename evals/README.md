# Evals for `unslop-ui`

## Local Claude Code trigger eval (global symlink)

Tests whether your globally installed `~/.claude/skills/unslop-ui` triggers on web UI tasks (Spanish + English, explicit + implicit) and stays silent on mobile/Flutter, prose/X articles, backend/SQL, CLI scripts, pure frontend logic, and new features.

```bash
cd ~/devel/unslop-ui
node evals/run-trigger-eval.mjs
```

Options:
- `--model sonnet|opus|haiku|default` (default: `sonnet`)
- `--concurrency 4`
- `--max-turns 2`
- `--only id1,id2`

Results are saved locally to `evals/last-results.json` (git-ignored).

## Upstream fixture & trigger eval

```bash
python3 evals/run.py --triggers
python3 evals/run.py form claims
```

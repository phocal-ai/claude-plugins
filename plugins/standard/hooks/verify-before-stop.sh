#!/bin/bash
# Stop: run the repository's gate (`"gate"` in .claude/standard.json, `pnpm check` by default) before Claude
# reports a change as done, and block the stop when it fails. Skipped when the tree is clean, in GitHub
# Actions (routines run the gate themselves), when re-prompted once already, and when the repository turned it
# off (`"hooks": { "checkOnStop": false }`, for a repository with a gate hook of its own).
set -euo pipefail
INPUT=$(cat)

[ "$(jq -r '.stop_hook_active // false' <<<"$INPUT")" = "true" ] && exit 0
[ -n "${GITHUB_ACTIONS:-}" ] && exit 0

cd "$(jq -r '.cwd' <<<"$INPUT")"
ROOT=$(git rev-parse --show-toplevel 2>/dev/null || true)
[ -n "$ROOT" ] && [ -f "$ROOT/.claude/standard.json" ] && [ -d "$ROOT/node_modules" ] || exit 0
cd "$ROOT"
[ "$(jq -r '.hooks.checkOnStop // true' .claude/standard.json)" = "true" ] || exit 0

if [ -z "$(git status --porcelain --untracked-files=normal)" ]; then
  exit 0
fi

GATE=$(jq -r '.gate // "pnpm check"' .claude/standard.json)
if ! CHECK_OUTPUT=$(bash -c "$GATE" 2>&1); then
  jq -n --arg reason "$GATE failed. Fix it before finishing, or say why it cannot pass:

$(tail -n 60 <<<"$CHECK_OUTPUT")" '{ decision: "block", reason: $reason }'
fi
exit 0

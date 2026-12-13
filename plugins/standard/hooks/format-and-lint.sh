#!/bin/bash
# PostToolUse (Write|Edit): format the edited file with the repository's oxfmt, then lint it with the
# repository's oxlint and hand any findings back to Claude, so they are fixed while the file is in view.
#
# Acts only in a repository that adopted the standard (.claude/standard.json) and did not turn this off
# (`"hooks": { "formatOnEdit": false }`). Uses the repository's installed tools, never a copy of its own, so
# the hook and CI cannot disagree. A file outside such a repository (memory files, other repos) is left alone.
set -euo pipefail
INPUT=$(cat)

FILE_PATH=$(jq -r '.tool_input.file_path // empty' <<<"$INPUT")
[ -n "$FILE_PATH" ] && [ -f "$FILE_PATH" ] || exit 0

case "$FILE_PATH" in
  *.ts | *.tsx | *.js | *.jsx | *.mjs | *.cjs | *.json | *.md | *.yml | *.yaml | *.css) ;;
  *) exit 0 ;;
esac

ROOT=$(git -C "$(dirname "$FILE_PATH")" rev-parse --show-toplevel 2>/dev/null || true)
[ -n "$ROOT" ] && [ -f "$ROOT/.claude/standard.json" ] || exit 0
[ "$(jq -r '.hooks.formatOnEdit != false' "$ROOT/.claude/standard.json")" = "true" ] || exit 0
cd "$ROOT"

if [ -x node_modules/.bin/oxfmt ]; then
  node_modules/.bin/oxfmt --write --no-error-on-unmatched-pattern "$FILE_PATH" >/dev/null 2>&1 || true
fi

case "$FILE_PATH" in
  *.ts | *.tsx | *.js | *.jsx | *.mjs | *.cjs) ;;
  *) exit 0 ;;
esac
[ -x node_modules/.bin/oxlint ] || exit 0

if ! LINT_OUTPUT=$(node_modules/.bin/oxlint --type-aware --disable-nested-config --deny-warnings "$FILE_PATH" 2>&1); then
  jq -n --arg reason "oxlint findings in $FILE_PATH (fix them now):

$LINT_OUTPUT" '{ decision: "block", reason: $reason }'
fi
exit 0

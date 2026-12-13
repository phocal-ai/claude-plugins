#!/bin/bash
# SessionStart: record the HEAD this session starts from, and install the repository's dependencies in a cloud
# session, so the other hooks have the tools they run. They act only with the repository's installed oxfmt, oxlint
# and gate, and a fresh cloud VM has no node_modules, so without this they would do nothing there and the gate would
# never run before a stop.
#
# Acts only in a repository that adopted the standard (.claude/standard.json), only when node_modules is missing,
# and only when it did not turn this off (`"hooks": { "installOnStart": false }`, for a repository whose own
# SessionStart hook or environment setup script installs). In a cloud session (CLAUDE_CODE_REMOTE=true) it runs
# `pnpm install --frozen-lockfile`. In a local session it installs nothing and tells Claude the hooks are idle
# until someone installs.
set -euo pipefail
INPUT=$(cat)

cd "$(jq -r '.cwd // "."' <<<"$INPUT")" 2>/dev/null || exit 0
ROOT=$(git rev-parse --show-toplevel 2>/dev/null || true)
[ -n "$ROOT" ] && [ -f "$ROOT/.claude/standard.json" ] || exit 0
cd "$ROOT"

# Record where and when this session started, so the Stop hook's commit stamps (`stampCommits`) ask only about
# commits this session made. Kept in the common git dir, so a worktree finds it. A resumed session keeps its first
# record; records older than 30 days are pruned.
SESSION=$(jq -r '.session_id // empty' <<<"$INPUT" | tr -cd '[:alnum:]-')
COMMON=$(git rev-parse --path-format=absolute --git-common-dir)
if [ -n "$SESSION" ] && [ -f "$COMMON/standard-session-$SESSION" ]; then touch "$COMMON/standard-session-$SESSION"; fi
find "$COMMON" -maxdepth 1 -type f -name 'standard-session-*' -mtime +30 -delete 2>/dev/null || true
if [ -n "$SESSION" ] && HEAD_NOW=$(git rev-parse -q --verify HEAD); then
  RECORD="$COMMON/standard-session-$SESSION"
  [ -f "$RECORD" ] || printf '%s %s\n' "$HEAD_NOW" "$(date +%s)" >"$RECORD"
fi

[ -f package.json ] || exit 0

[ "$(jq -r '.hooks.installOnStart != false' .claude/standard.json)" = "true" ] || exit 0
[ -d node_modules ] && exit 0

context() {
  jq -n --arg context "$1" '{ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: $context } }'
}

if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  context "This repository has no node_modules, so the standard's format, lint and Stop-gate hooks are idle. Run pnpm install before editing code."
  exit 0
fi

if command -v pnpm >/dev/null 2>&1; then
  PNPM=(pnpm)
elif command -v corepack >/dev/null 2>&1; then
  PNPM=(corepack pnpm)
else
  context "This repository has no node_modules and the session has neither pnpm nor corepack, so the standard's format, lint and Stop-gate hooks are idle. Install pnpm, then run pnpm install."
  exit 0
fi

if OUTPUT=$("${PNPM[@]}" install --frozen-lockfile 2>&1); then
  context "Installed dependencies with pnpm install --frozen-lockfile, so the standard's hooks and gate can run."
else
  context "pnpm install --frozen-lockfile failed at session start, so the standard's format, lint and Stop-gate hooks are idle until it succeeds. Last lines:
$(tail -n 20 <<<"$OUTPUT")"
fi
exit 0

#!/bin/bash
# Stop: run the repository's gate (`"gate"` in .claude/standard.json, `pnpm check` by default) before Claude
# reports a change as done, and block the stop when it fails. Skipped when the tree is clean, in GitHub
# Actions (routines run the gate themselves), when re-prompted once already, and when the repository turned it
# off (`"hooks": { "checkOnStop": false }`, for a repository with a gate hook of its own).
#
# When the gate passes and the repository has a verification skill (.claude/skills/verify/ from /verify:create,
# or .claude/skills/verify-*/ from verify 1.x), block once more with the proof bar: a passing gate is not proof the
# change works. Asked once
# per state of the working tree, so a later turn that changes nothing is not asked again. Turned off with
# `"hooks": { "proofOnStop": false }`.
set -euo pipefail
INPUT=$(cat)

[ "$(jq -r '.stop_hook_active // false' <<<"$INPUT")" = "true" ] && exit 0
[ -n "${GITHUB_ACTIONS:-}" ] && exit 0

cd "$(jq -r '.cwd' <<<"$INPUT")"
ROOT=$(git rev-parse --show-toplevel 2>/dev/null || true)
[ -n "$ROOT" ] && [ -f "$ROOT/.claude/standard.json" ] && [ -d "$ROOT/node_modules" ] || exit 0
cd "$ROOT"
[ "$(jq -r '.hooks.checkOnStop != false' .claude/standard.json)" = "true" ] || exit 0

if [ -z "$(git status --porcelain --untracked-files=normal)" ]; then
  exit 0
fi

VERIFY_NAME=""
for skill in .claude/skills/verify/SKILL.md .claude/skills/verify-*/SKILL.md; do
  if [ -f "$skill" ]; then
    VERIFY_NAME=$(basename "$(dirname "$skill")")
    break
  fi
done

# The proof bar, adapted from pstack's "Verify the result" guide (Lauren Tan, MIT; see the plugin's NOTICE).
proof_bar() {
  local ui="walks the changed flow in the running app"
  [ -n "$VERIFY_NAME" ] && ui="$ui with /$VERIFY_NAME (launch, doctor, drive the feature, keep the evidence, clean up)"
  cat <<EOF
Proof bar: a passing gate is not proof the change works. "It compiles" is not evidence. Check the real thing:
- A CLI change runs the real command.
- A UI change $ui.
- A parser or migration replays a saved input.
- A storage change reads back the written value.
- A perf change compares before and after.
Report the commands you ran and what they showed. If a check could not run, say inconclusive, not done.
EOF
}

GATE=$(jq -r '.gate // "pnpm check"' .claude/standard.json)
if ! CHECK_OUTPUT=$(bash -c "$GATE" 2>&1); then
  jq -n --arg reason "$GATE failed. Fix it before finishing, or say why it cannot pass. Once it passes, meet the proof bar.

$(proof_bar)

$(tail -n 60 <<<"$CHECK_OUTPUT")" '{ decision: "block", reason: $reason }'
  exit 0
fi

[ -n "$VERIFY_NAME" ] || exit 0
[ "$(jq -r '.hooks.proofOnStop != false' .claude/standard.json)" = "true" ] || exit 0

# Ask once per tree state: the diff against HEAD plus each untracked path with its content (a symlink by its
# target; a directory, such as a nested repository, by its name only), hashed. Kept in the git dir, so it never
# shows up as a change itself.
STATE=$({
  git diff HEAD 2>/dev/null || git diff
  git ls-files --others --exclude-standard -z | while IFS= read -r -d '' path; do
    printf '%s\n' "$path"
    if [ -L "$path" ]; then readlink -- "$path" || true; elif [ -f "$path" ]; then git hash-object -- "$path" || true; fi
  done
} | git hash-object --stdin)
SEEN="$(git rev-parse --git-dir)/standard-proof-bar"
[ "$(cat "$SEEN" 2>/dev/null || true)" = "$STATE" ] && exit 0
printf '%s\n' "$STATE" >"$SEEN"

jq -n --arg reason "$GATE passed. $(proof_bar)
If this turn already proved it, or changed nothing a user can see (docs, config, tests only), say so in one line and stop." \
  '{ decision: "block", reason: $reason }'
exit 0

#!/bin/bash
# Stop: run the repository's gate (`"gate"` in .claude/standard.json, `pnpm check` by default) before Claude
# reports a change as done, and block the stop when it fails. Skipped when the tree is clean, in GitHub
# Actions (routines run the gate themselves), when re-prompted once already, and when the repository turned it
# off (`"hooks": { "checkOnStop": false }`, for a repository with a gate hook of its own).
#
# When the gate passes and the repository has a verification skill (.claude/skills/verify/ from /verify:create,
# or .claude/skills/verify-*/ from verify 1.x), block once more with the proof bar: a passing gate is not proof the
# change works. Asked once per state of the working tree, so a later turn that changes nothing is not asked again.
# Turned off with `"hooks": { "proofOnStop": false }`.
#
# Each check can also be set to "observe" (log what it would have blocked, block nothing), and an opt-in third check,
# `stampCommits`, asks this session's unpushed commits for a `Verified-by:` trailer.
set -euo pipefail
INPUT=$(cat)

[ "$(jq -r '.stop_hook_active // false' <<<"$INPUT")" = "true" ] && exit 0
[ -n "${GITHUB_ACTIONS:-}" ] && exit 0

cd "$(jq -r '.cwd' <<<"$INPUT")"
ROOT=$(git rev-parse --show-toplevel 2>/dev/null || true)
[ -n "$ROOT" ] && [ -f "$ROOT/.claude/standard.json" ] || exit 0
cd "$ROOT"

# Each of the two checks is on ("enforce", the default, or true), "observe" or off (false). Observe logs what it
# would have blocked to standard-hooks.log in the git dir and lets the stop through, so a repository can review
# false positives before it enforces.
mode() {
  jq -r --arg key "$1" '.hooks[$key] | if . == false then "off" elif . == "observe" then "observe" else "enforce" end' \
    .claude/standard.json
}
log() {
  jq -cn --arg hook "$1" --arg detail "$2" '{ time: (now | todate), hook: $hook, would: "block", detail: $detail }' \
    >>"$(git rev-parse --absolute-git-dir)/standard-hooks.log"
}
# Commit stamps, off unless `"stampCommits"` is "observe" or "enforce": each commit this session made that is not
# on a remote yet says how it was verified, in a `Verified-by:` trailer (`/verify` with its evidence path, the
# commands that ran, or `none` with the reason), so `git log --grep` finds the commits nobody verified. "This
# session" means after the HEAD and the time the SessionStart hook recorded for it; without that record, or with a
# recorded HEAD that no longer resolves, nothing is asked. Merge commits, and commits dated before the session
# started (an existing or merged-in branch), are left out. Asked once per HEAD; in enforce mode the request rides
# along with any other block, so it never costs the gate its turn.
GITDIR=$(git rev-parse --absolute-git-dir)
STAMP_TEXT=""
STAMP_MODE=$(jq -r '.hooks.stampCommits // false | if . == "observe" or . == "enforce" then . else "off" end' .claude/standard.json)
SESSION=$(jq -r '.session_id // empty' <<<"$INPUT" | tr -cd '[:alnum:]-')
COMMON=$(git rev-parse --path-format=absolute --git-common-dir)
read -r BASE STARTED < <( [ -n "$SESSION" ] && cat "$COMMON/standard-session-$SESSION" 2>/dev/null || true) || true
if [ "$STAMP_MODE" != "off" ] && [ -n "${BASE:-}" ] && git cat-file -e "$BASE^{commit}" 2>/dev/null \
  && HEAD_NOW=$(git rev-parse -q --verify HEAD); then
  [[ "${STARTED:-}" =~ ^[0-9]+$ ]] || STARTED=0
  UNSTAMPED=$( { git rev-list --no-merges --format='%ct %H' "$BASE..HEAD" --not --remotes 2>/dev/null || true; } \
    | while read -r time commit; do
      # rev-list --format prints a "commit <sha>" header line before each formatted line.
      [ "$time" != "commit" ] && [ "$time" -ge "$STARTED" ] || continue
      [ -n "$(git log -1 --format='%(trailers:key=Verified-by,valueonly)' "$commit")" ] \
        || git log -1 --format='%h %s' "$commit"
    done | head -n 20)
  SEEN_STAMP="$GITDIR/standard-stamp-$STAMP_MODE"
  if [ -n "$UNSTAMPED" ] && [ "$(cat "$SEEN_STAMP" 2>/dev/null || true)" != "$HEAD_NOW" ]; then
    printf '%s\n' "$HEAD_NOW" >"$SEEN_STAMP"
    if [ "$STAMP_MODE" = "observe" ]; then
      log stampCommits "unpushed commits without Verified-by: $(tr '\n' ';' <<<"$UNSTAMPED")"
    else
      STAMP_TEXT="These commits from this session are not pushed yet and do not say how they were verified:
$UNSTAMPED
Add a Verified-by: trailer to each (git commit --amend for the last one, git rebase for older ones): /verify with its evidence path, the commands or tests that ran, or none with the reason."
    fi
  fi
fi

# Block with a reason, carrying a pending stamp request along; or, with nothing else to say, block for the stamp
# request alone.
block() {
  jq -n --arg reason "$1${STAMP_TEXT:+

$STAMP_TEXT}" '{ decision: "block", reason: $reason }'
  exit 0
}
finish() {
  [ -n "$STAMP_TEXT" ] && { local text=$STAMP_TEXT; STAMP_TEXT=""; block "$text"; }
  exit 0
}

[ -d node_modules ] || finish
CHECK_MODE=$(mode checkOnStop)
[ "$CHECK_MODE" = "off" ] && finish

[ -n "$(git status --porcelain --untracked-files=normal)" ] || finish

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
  if [ "$CHECK_MODE" = "observe" ]; then
    log checkOnStop "$GATE failed: $(tail -n 5 <<<"$CHECK_OUTPUT")"
    finish
  fi
  block "$GATE failed. Fix it before finishing, or say why it cannot pass. Once it passes, meet the proof bar.

$(proof_bar)

$(tail -n 60 <<<"$CHECK_OUTPUT")"
fi

[ -n "$VERIFY_NAME" ] || finish
PROOF_MODE=$(mode proofOnStop)
[ "$PROOF_MODE" = "off" ] && finish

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
SEEN="$GITDIR/standard-proof-bar"
[ "$(cat "$SEEN" 2>/dev/null || true)" = "$STATE" ] && finish
printf '%s\n' "$STATE" >"$SEEN"

if [ "$PROOF_MODE" = "observe" ]; then
  log proofOnStop "$GATE passed; would ask for the proof bar with /$VERIFY_NAME"
  finish
fi

block "$GATE passed. $(proof_bar)
If this turn already proved it, or changed nothing a user can see (docs, config, tests only), say so in one line and stop."

---
name: review
description: 'Review recent changes against the phocal-ai engineering standard this repository declares: its config and the conventions of each of its profiles (TypeScript and testing always, Effect 4 with the effect profile), plus the repository''s own rules, when the repository has a verify skill, the changed features proven in the running app, and a security pass over the diff (observe mode by default). Use for "/standard:review", "review against the standard", "does this follow our conventions". Not a bug hunt; use /code-review for that.'
disable-model-invocation: true
---

Review the recent work in this conversation (or, when there is none, the diff against the repository's integration branch, or the paths the person names) against the standard this repository declares, as a senior engineer would before approving it. The question is "does this follow our standard?", not "is this correct?": correctness bugs are `/code-review`'s job, so leave them out unless one also breaks a convention below.

## 1. What this repository declares

Read `.claude/standard.json`. If it is missing, the repository has not adopted the standard: say so, point at `/standard:apply`, and stop.

Note the `profiles` and the `overrides`. A difference the repository recorded as an override, with its reason, is not a finding.

## 2. Earlier rounds

Look for earlier reviews of this change, in this conversation or on its pull request (its reviews and review comments, through `gh api`). Review has to converge, so when there are any:

- Review only what changed since the last review (`git diff <reviewed commit>..HEAD`); when that commit is gone after a rebase, review the full diff but still don't repeat settled findings, and check that each earlier blocking finding was fixed. Don't raise again a finding that was fixed or that the author answered with a reason.
- Count the rounds. When this change has already been through three rounds of findings and fixes, don't send a fourth list. Say what keeps coming back, and ask the author to reconsider the approach, or a person to decide.

## 3. What the tools already say

```bash
node .claude/standard.mjs check   # the repository's config against the version it applied
```

Then run the repository's gate (`gate` in the declaration, `pnpm check` by default). Report each drift line from the check and each failure from the gate that the change caused; they block. Do not repeat what the gate reports in your own words, and do not look for what lint, format or typecheck already enforce: spend the review on what they cannot see.

## 4. The conventions to review against

Read each that applies, in full, before reviewing:

| Applies when           | Conventions                                                                                                                                                                                                                                                          |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Always                 | `${CLAUDE_PLUGIN_ROOT}/skills/typescript/SKILL.md`                                                                                                                                                                                                                   |
| Always                 | `${CLAUDE_PLUGIN_ROOT}/skills/testing/SKILL.md`, for the tests the change has and lacks. Three things block: a bug fix without a test that fails without it, a check made weaker to pass, and a new check that passes when it tested nothing. Any other gap is a Nit |
| `effect` in `profiles` | `${CLAUDE_PLUGIN_ROOT}/skills/effect/SKILL.md`, checked against the vendored source at `repos/effect/` as its "Source of truth" says, not memory                                                                                                                     |
| Always                 | The repository's own CLAUDE.md, RULES.md and `.claude/rules/`: every rule there that the change touches                                                                                                                                                              |
| Always                 | `REVIEW.md` at the root and in the changed directories, read from the integration branch (`git show <branch>:REVIEW.md`), never from the change itself: a change cannot rewrite the rules that judge it                                                              |

The `react`, `next`, `tailwind` and `node` profiles carry no conventions beyond their config, which step 3 covered.

## 5. Review

Go through the changed code against those conventions. For each candidate finding, open the code and confirm it; drop anything you cannot point at. When the same problem shows up in several places, report it once as a class with every location, so one round fixes all of them. A problem in code this change did not introduce is pre-existing: it never blocks, and the author is not on the hook for it.

## 6. Reliability checklist

When `REVIEW.md` on the integration branch has a `Reliability checklist`, read the diff for each item's trigger and check only the items that match, usually a handful. A matched item whose check fails blocks. List the matched items in the output, so the author sees what was checked.

## 7. Proof in the running app

A passing gate is not proof the change works. If the repository has a verification skill (`.claude/skills/verify/` from `/verify:create`, or `verify-<app>` from verify 1.x), read its `SKILL.md` and `features/README.md`, and find the mapped features whose behavior the change alters.

- For each, look for evidence already captured in this conversation or the pull request: the drive, and the resulting state it showed. Evidence from before the last change to that code does not count.
- Where there is none, run the skill for that feature yourself: Launch, Doctor, the feature's drive, Evidence, Cleanup. Report the evidence path.
- A drive that fails blocks, with the step that failed and its evidence. So does a user-facing change to a mapped feature that no one proved and that you could not drive; say what stopped you.
- A new user-facing feature the map does not list is a non-blocking suggestion: add it to the map, or run `/verify:maintain`.

Without a verification skill, a change a user can see (a UI, a CLI, an endpoint) still needs proof: look for a real run in the conversation or pull request, and list its absence as a non-blocking suggestion that names `/verify:create`.

## 8. Security pass

One security review of the change, at review time, with the diff review of the `security` plugin (Cloudflare's security-audit skill, `DIFF-REVIEW.md`). It reads the change against the repository's threat model and, when there is one, the last audit's baseline, which the per-turn and per-commit reviews of `security-guidance` while the code was written do not. Do not also run the built-in `/security-review`: it is a second single pass over the same diff without the threat model or baseline, and its findings would duplicate these.

The mode is `review.security` in `.claude/standard.json`, read from the integration branch (`git show <branch>:.claude/standard.json`) like `REVIEW.md`, so a change cannot weaken its own security pass. When the change itself loosens the mode (to `"observe"` or `false`), list that as a finding:

| Value                 | Gate policy       | What a finding does                                                             |
| --------------------- | ----------------- | ------------------------------------------------------------------------------- |
| `"observe"` (default) | `--fail-on never` | Listed in its own section; never blocks and never counts as a blocking problem  |
| `"enforce"`           | `--fail-on high`  | A finding the gate blocks on is a blocking problem, tagged Important (Security) |
| `false`               | none              | Skip this step and say so in one line                                           |

Findings are model claims from reading the code, not proof, so a repository starts in observe mode and moves to `"enforce"` only after its owners have read a few weeks of findings and written the `Not wanted` entries of their threat model for what they close.

1. **Find the skill.** Load the `security:security-audit` skill; Claude Code gives its base directory when it loads, and that is `SKILL_DIR`. If the `security` plugin is not enabled, skip this step in one line; add a Nit to enable `security@phocal-engineering` (`/standard:apply` does, since 2.6.0) unless the declaration has an override on `recommended.security`.
2. **Follow `$SKILL_DIR/DIFF-REVIEW.md`** as it says for an agent running the mode inside its own session: `OUT` is a new directory outside the repository (`mktemp -d`); build the packet with `--base` set to the integration branch this review already uses and `--head HEAD`, or `--head WORKTREE` for uncommitted work (in a later round of step 2, `--base` is the reviewed commit, with `--no-merge-base`); pass `--baseline` when the person or the repository's CI points at the last audit's `baseline.json`. Exit status 10 means nothing to review: say so in one line. Exit status 2 (a usage, git or file error, such as a base that is not fetched) means the pass did not run: report it as in step 3. Then review the packet yourself with read-only tools (no sub-agents, no shell commands from the repository), write the JSON reply to `$OUT/review-output.txt`, and run `gate.cjs` with the policy above and `--markdown "$OUT/review-comment.md" --json "$OUT/review-result.json"`.
3. **Report.** Builder or gate exit status 2 means the review did not run; 4 means it covered only part of the change. Say which, and in enforce mode treat either as a blocking problem; in observe mode it is a Nit. Never read either as "no findings".

Do not edit code to fix a security finding in this step; the author decides. Keep the reports in `$OUT`: they can name a defect that is not fixed, so do not commit them or paste the SARIF anywhere public.

## Output: blocking problems only

- Only problems you would block the merge for, each tagged Important. For each: `file:line` (every location, for a class), the convention it breaks (the skill and its section, or the repository rule), and the change that fixes it.
- The reliability checklist items the diff matched, one line each, whether or not they found anything.
- A `Security (observe)` section in observe mode: each finding the gate reported with its severity, confidence, `file:line` and one-line attack path, or one line saying the pass found nothing, was skipped, or did not complete. These never count toward the blocking problems. In enforce mode, blocking security findings are listed with the other blocking problems, tagged Important (Security).
- Mark anything you could not confirm and say where you looked.
- Non-blocking suggestions go in one short trailing list of at most five items, each tagged Nit or Pre-existing.
- Start with the count of blocking problems, and the round number when there were earlier reviews. If nothing blocks, say so in one line.

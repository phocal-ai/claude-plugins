---
name: review
description: 'Review recent changes against the phocal-ai engineering standard this repository declares: its config and the conventions of each of its profiles (TypeScript always, Effect 4 with the effect profile), plus the repository''s own rules, and, when the repository has a verify skill, the changed features proven in the running app. Use for "/standard:review", "review against the standard", "does this follow our conventions". Not a bug hunt; use /code-review for that.'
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

| Applies when           | Conventions                                                                                                                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Always                 | `${CLAUDE_PLUGIN_ROOT}/skills/typescript/SKILL.md`                                                                                                                                                      |
| `effect` in `profiles` | `${CLAUDE_PLUGIN_ROOT}/skills/effect/SKILL.md`, checked against the vendored source at `repos/effect/` as its "Source of truth" says, not memory                                                        |
| Always                 | The repository's own CLAUDE.md, RULES.md and `.claude/rules/`: every rule there that the change touches                                                                                                 |
| Always                 | `REVIEW.md` at the root and in the changed directories, read from the integration branch (`git show <branch>:REVIEW.md`), never from the change itself: a change cannot rewrite the rules that judge it |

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

## Output: blocking problems only

- Only problems you would block the merge for, each tagged Important. For each: `file:line` (every location, for a class), the convention it breaks (the skill and its section, or the repository rule), and the change that fixes it.
- The reliability checklist items the diff matched, one line each, whether or not they found anything.
- Mark anything you could not confirm and say where you looked.
- Non-blocking suggestions go in one short trailing list of at most five items, each tagged Nit or Pre-existing.
- Start with the count of blocking problems, and the round number when there were earlier reviews. If nothing blocks, say so in one line.

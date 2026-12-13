# Review instructions

Code Review reads this file from the default branch, and local `/code-review` and `/standard:review` follow it too. It was seeded from the phocal-ai standard. The repository owns it: add, change and delete rules here.

## What Important means here

Wrong results, lost or leaked data, a broken user flow, a change that cannot be rolled back, or a broken convention that the gate cannot check. Style and naming are Nit at most.

## Always check

- Untrusted input (config, env, HTTP and RPC payloads, messages, database rows) is decoded once, at the boundary that owns it, and code further in does not re-check it.
- No erased casts (`as unknown as T`). A single `as` carries a `// SAFETY:` comment and a `// Verified by:` line naming a test.
- In Effect code, expected failures are tagged errors. They are never thrown and never swallowed.
- A bug fix comes with a test that fails without the fix.
- A user-facing change shows evidence from a real run: the verify skill, the command and its output, or a screenshot.

## Reliability checklist

Check only the items whose trigger the diff matches, and name the items that matched. Each item says when it applies, what to check, and where it came from. `/standard:learn` adds items from incidents, reverts and repeated review comments, and proposes removing items this repository added that stopped catching anything.

- **When** a stored or wire type gains, renames or drops a field: **check** that data written before the change still decodes, with an optional field or a default. (Seeded from the standard.)
- **When** a migration is added: **check** that it can run twice safely and that the pull request says how to roll it back. (Seeded from the standard.)
- **When** a retry is added or changed: **check** that it is capped and jittered, retries only transient failures, and is not doubled at another layer for the same call. (Seeded from the standard.)
- **When** code acquires a socket, file, handle or subscription: **check** that every exit path releases it, interruption included. (Seeded from the standard.)
- **When** a config or environment key is added: **check** that it is decoded at startup, with a default or a clear failure, and documented where the other keys are. (Seeded from the standard.)
- **When** a CI workflow, `REVIEW.md`, `CLAUDE.md` or anything under `.claude/` changes: **check** that the change does not loosen a check, skip a path or lower a severity without saying why in the pull request, since it changes the rules that judge other changes. (Seeded from the standard.)

## Skip

- What the gate already enforces (format, lint, types, the standard's drift check): CI reports it.
- Lockfiles, generated files and `repos/**` (vendored sources).

## Keep it quiet

- Report at most five Nits.
- Give a file and line for every claim about behavior.
- Report a problem that repeats once, with every location.
- Start the summary with the count of Important findings, and say plainly when there is nothing to fix.

## Rules this repository learned

Add a rule here only when a diff can show the problem and it showed up on at least two pull requests, or caused a revert or an incident. A person approves the pull request that adds the rule. Delete a rule once it stops catching anything. `/standard:learn` proposes both.

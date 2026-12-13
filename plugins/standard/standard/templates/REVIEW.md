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

## Skip

- What the gate already enforces (format, lint, types, the standard's drift check): CI reports it.
- Lockfiles, generated files and `repos/**` (vendored sources).

## Keep it quiet

- Report at most five Nits.
- Give a file and line for every claim about behavior.
- Report a problem that repeats once, with every location.
- Start the summary with the count of Important findings, and say plainly when there is nothing to fix.

## Rules this repository learned

Add a rule here only when the same problem showed up on at least two pull requests and a diff can show it. A person approves the pull request that adds the rule. Delete a rule once it stops catching anything.

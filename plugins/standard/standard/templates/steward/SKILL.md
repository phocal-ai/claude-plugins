---
name: steward
description: House rules for looking after pull requests in this repository. Read by /ship, /steward and PR Steward.
user-invocable: false
disable-model-invocation: true
---

Seeded from the phocal-ai standard. The repository owns this file: add, change and delete rules here. Anyone who can merge can edit it, so review changes to it as carefully as changes to CI.

- Run the repository's gate before pushing a fix. The gate is `gate` in `.claude/standard.json`, or `pnpm check` by default.
- Use pnpm only, never npm or yarn. Regenerate `pnpm-lock.yaml` with `pnpm install`, never by hand.
- Never edit `repos/**`. Vendored sources change only through `/standard:apply`.
- Never loosen the standard to make a check pass. Leave `.claude/standard.json`, `.claude/standard.lock.json` and `.claude/standard.mjs` to `/standard:apply` and `/standard:override`.
- A test that fails only sometimes is a bug. Don't add a sleep, a retry or a longer timeout to make it pass. Report it when the cause isn't in this pull request.
- After three pushes for the same issue, stop and report what you tried.
- Leave comments about design, API shape and scope to the author.

## Rules this repository learned

Add a rule here only when the same pull-request chore came up at least twice.

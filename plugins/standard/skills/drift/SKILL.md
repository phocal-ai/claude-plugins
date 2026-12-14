---
name: drift
description: Check the current repository against the phocal-ai engineering standard and explain what drifted, which overrides are stale and whether a newer standard exists. Use for "/standard:drift", "check drift", "are we on the standard", "is the standard up to date here".
---

Report how the current repository differs from the standard. Read-only: change nothing.

1. Run both checks:

   ```bash
   node .claude/standard.mjs check                       # against the version this repository applied (offline)
   node ${CLAUDE_PLUGIN_ROOT}/scripts/standard.mjs check --standard ${CLAUDE_PLUGIN_ROOT}/standard --strict
   ```

   The first catches hand edits since the last apply. The second compares with the plugin's newest standard, so a newer version shows up as drift on whatever it changed, and `--strict` also fails on overrides that match nothing any more or are past their `review` date.

   If `.claude/standard.json` is missing, the repository has not adopted the standard: say so and point at `/standard:apply`.

2. Report, shortest first:
   - The applied version and the newest one, and the CHANGELOG entries in between (`${CLAUDE_PLUGIN_ROOT}/CHANGELOG.md`), one line each.
   - Each drift path: what the standard expects, what the repository has, and whether `/standard:apply` would fix it mechanically or it needs a decision.
   - A `source.*` drift (the vendored Effect source is missing or at another version than the installed one) is mechanical when `repos/effect/` is absent or is already the subtree: `/standard:apply` adds or pulls it at the right tag. A copy added another way has to be removed first, and a repository that cannot vendor needs an override: both are decisions for the person. Until then, Claude reads `node_modules/effect/` instead.
   - A `recommended.*` drift (a recommended plugin not enabled, its marketplace not added, an `env` value unset, an MCP server missing) is mechanical: the drift line names the signal that matched, such as `profile next` or `file vercel.json`, and `/standard:apply` writes the setup. Whether the signal is right is a decision: a Next.js app that does not deploy to Vercel records an override on `recommended.vercel`.
   - An `INFO` line (`advisory.*`) is information for the owners, never drift, and never a reason to run `/standard:apply`: the check passes with it. Today the one advisory is `advisory.radix`, a repository on Radix UI. List it once with its message: the standard's target for Radix code is Base UI, moved with the design plugin's `migrate-radix-to-base` skill when the owners decide, and new UI uses UI SDK. Don't migrate anything from here. When the owners have decided to stay, they record `/standard:override` on `advisory.radix` with their reason.
   - Overrides that are unused (remove them), invalid (no reason) or due for review.

3. Recommend one next step: nothing, `/standard:apply`, or a decision for the person.

## In a scheduled run

When a schedule runs this without a person (the weekly drift routine), and the second check finds drift: run `/standard:apply` on a new branch `standard/v<version>` from the repository's integration branch (`dev`), pass the gate, push, and open a pull request whose description is the report above. Never merge it. When a pull request from an earlier run is still open, update that one instead of opening another. An `INFO` line alone is not drift: open nothing for it. When nothing drifted, open nothing; a stale override alone is listed in an issue titled `standard: overrides due for review`, updated rather than duplicated.

Whether or not anything drifted, then follow `${CLAUDE_PLUGIN_ROOT}/skills/learn/SKILL.md` (`/standard:learn`), which may open its own pull request of proposed review rules.

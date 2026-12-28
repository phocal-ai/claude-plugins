# Changelog

Every change to the standard, newest first. `/standard:apply` reads the entries between a repository's applied version and the newest, and follows their migration notes. The version in `standard/standard.json` and `.claude-plugin/plugin.json` move together.

- **Major**: a requirement that existing conforming code may fail (a new strict flag, a rule at error, a formatter option).
- **Minor**: a new profile, a raised tool minimum, a new rule at warn, a new seeded file.
- **Patch**: skills, hooks or wording only; no repository drifts.

## 2.11.0 (2026-12-28)

Tool minimums raised to the newest releases on npm.

- `oxlint` ^1.98.0 → ^1.100.0
- `oxlint-tsgolint` ^7.0.2009 → ^7.1.2000
- `oxfmt` ^0.83.0 → ^0.85.0
- `typescript` ^7.0.2 → ^7.1.2
- `turbo` ^2.11.14 → ^2.11.17
- `@effect/tsgo` ~0.78.0 → ~0.80.0
- Migration: `/standard:apply` raises the ranges and installs; fix what the new versions report, or record an override.

## 2.10.1 (2026-12-26)

Our testing principles in one place, for every repository and language.

- New `testing` skill: thirteen first principles, from stating what must hold before testing it, to seeing every check fail once, runs that replay from a seed, faults and kills as normal input, and proof in the running app. It says what each testing layer sees and is blind to, and how much testing a kind of change deserves. Claude loads it when planning, writing or reviewing tests. A repository's own rules win where they differ.
- `/standard:review` reads it with the `typescript` skill, for every repository.
- typescript skill: points to it for what to test and how much. Property tests and flaky tests in TypeScript stay there.
- Migration: none required.

## 2.10.0 (2026-12-14)

Tool minimums raised to the newest releases on npm.

- `oxlint` ^1.96.0 → ^1.98.0
- `oxfmt` ^0.75.0 → ^0.83.0
- `@effect/tsgo` ~0.76.0 → ~0.78.0
- Migration: `/standard:apply` raises the ranges and installs; fix what the new versions report, or record an override.

## 2.9.0 (2026-12-14)

A seeded `DESIGN.md` for repositories with a UI.

- `/standard:new` with the `react` profile also writes `DESIGN.md` from `standard/templates/` (the repository's design rules, empty sections for surfaces, color, typography, spacing and layout, motion, interaction and copy, and how to write a rule) and a `CLAUDE.md` with the line `Before building or changing UI, read DESIGN.md.`, so agents load it. The design plugin's `/design:learn-taste` (design 1.3.0) fills it from a person's corrections. Like `REVIEW.md`, the repository owns it and it is never drift.
- Migration: run `/standard:apply`. A repository with the `react` profile and no `DESIGN.md` gets the seeded one, and its `CLAUDE.md` (or `AGENTS.md`) gets the pointer line if it lacks it. An existing `DESIGN.md` is kept as it is. Other repositories are unchanged.

## 2.8.0 (2026-12-14)

UI SDK is the primitive layer for new UI, and the drift check lists Radix as information.

- `/standard:new`: `packages/ui` (the `react` profile) depends on [UI SDK](https://ui-sdk.dev) (`@ui-sdk/core` and `@ui-sdk/react`, pinned to `0.1.0-beta.25`, Vercel Labs, Apache-2.0, beta) and ships a starter `Button` that wraps UI SDK's, with a server-rendering test; `apps/web` (the `next` profile) imports `@ui-sdk/core/layer.css` first in `globals.css` and renders the `Button` as a link. The scaffold fixture's gate passes on it; with `tailwind`, `globals.css` also sources `packages/ui/src` so the starter's classes reach the CSS.
- New setup `ui-sdk`: a repository that depends on any `@ui-sdk/` package enables `design@phocal-engineering`, which now bundles the `ui-sdk` skill (design 1.2.0). UI SDK's Agent Bridge (`createAgent`, WebMCP through `registerTools`) is a library API in the app, not an MCP server, so the setup adds nothing to `.mcp.json`.
- `recommended.json` dependencies ending in `*` match by prefix (`@ui-sdk/*`), and the signal names each package that matched.
- New `advisories` in `recommended.json`, with the same `when` signals as a setup: the check lists each that applies as `INFO advisory.<name>` (`info` in `--json`), never as drift, so it never fails the gate; an override on `advisory.<name>` silences it. The first is `advisory.radix`, for `radix-ui` or any `@radix-ui/` package: the target for existing Radix code is Base UI, moved with the design plugin's `migrate-radix-to-base` skill when the owners decide; new UI uses UI SDK.
- Migration: run `/standard:apply`. Nothing changes for most repositories. A repository on UI SDK gets the design plugin if it lacks it. A Radix repository sees an `INFO` line and keeps passing; its owners decide when to move to Base UI, or record an override on `advisory.radix` to stay. Existing UI code is never migrated by the standard.

## 2.7.0 (2026-12-14)

The shadcn MCP server for repositories that use shadcn/ui.

- New setup `shadcn`: a repository with a `components.json` at the root or in a workspace package enables `design@phocal-engineering` (which now bundles the `shadcn` skill, design 1.1.0) and adds the shadcn MCP server to `.mcp.json` as `shadcn` (`npx shadcn@latest mcp`, per [ui.shadcn.com/docs/mcp](https://ui.shadcn.com/docs/mcp)). The server browses, searches and installs items from the registries `components.json` configures. It reads `components.json` from its working directory, the repository root, so when the file is only in a workspace package `/standard:apply` writes an entry that runs it there (`"command": "sh", "args": ["-c", "cd packages/ui && npx shadcn@latest mcp"]`); the drift check looks at the server name only.
- Migration: run `/standard:apply`. A shadcn repository gets the plugin and the `.mcp.json` entry (each contributor approves the server on their next session); others are unchanged. A repository whose `components.json` is not shadcn's records an override on `recommended.shadcn`.

## 2.6.0 (2026-12-14)

A security setup for every repository, and a security pass in `/standard:review`.

- `recommended.json` gains `when.always`, for a setup every repository gets (signal `every repository`).
- New setup `security` (every repository): enables `security-guidance@claude-plugins-official` (Anthropic; pattern warnings on each edit, a diff review at the end of each turn, an agentic review and a live-key search on each commit; needs Python 3.8+ and Claude credentials) and `security@phocal-engineering` (Cloudflare's security-audit skill: diff review, full audit, threat model draft, OSV dependency check), and adds the `claude-plugins-official` marketplace.
- New setup `security-triage`: a repository with `.github/workflows/codeql.yml`, `.github/codeql/`, `.semgrep.yml`, `.semgrep/` or `.snyk`, or listed by name, enables `claude-security@claude-plugins-official` (Anthropic, beta) to triage its scanners' SARIF. Its GitHub Action is never added by the standard; owners add it by hand from the plugin's `CI.md`.
- `/standard:review`: new step 8, a security pass with the `security` plugin's diff review against the repository's threat model and, when given, the last audit's baseline. `review.security` in `.claude/standard.json` sets the mode: `"observe"` (default, `--fail-on never`: findings are listed in their own section and never block), `"enforce"` (`--fail-on high`; upstream advises against its optional second check at that level), or `false`. It replaces the built-in `/security-review`, so the two never report the same diff twice.
- Migration: run `/standard:apply`. Every repository gets the two security plugins (each contributor accepts them on their next session); one with a SARIF scanner also gets `claude-security`. A repository whose contributors cannot run the security-guidance hooks (no Python) records an override on `recommended.security`. Leave `review.security` unset (observe) until the owners have written a threat model and read a few weeks of findings.

## 2.5.0 (2026-12-14)

A recommended Claude Code setup for what a repository is, starting with Vercel and UI repositories.

- New `standard/recommended.json`: each entry maps signals (a file at the root or in a workspace package, a declared profile, a dependency) to plugins for `enabledPlugins`, settings `env` and MCP servers for `.mcp.json`. It is part of the resolved standard, so the lock carries it.
- `vercel`: a repository with `vercel.json` or `vercel.ts`, or the `next` profile, enables `vercel@claude-plugins-official` (Vercel product skills, `/deploy`, `/env`, `/status` and the Vercel MCP server) and `vercel@phocal-engineering` (coding guidance and Turborepo), adds the `claude-plugins-official` marketplace, and sets `VERCEL_PLUGIN_TELEMETRY` to `off`, since the official plugin sends usage telemetry by default.
- `ui`: a repository with the `react`, `next` or `tailwind` profile enables `design@phocal-engineering`.
- The drift check reports what an applying setup lacks as `recommended.<name>.*`, naming the signal that matched. `render` includes the setup, `/standard:new` writes it, and the new `recommended` command lists what applies and why. `.claude/standard.json` can opt in by name (`"recommended": ["vercel"]`) for a repository linked only through a gitignored `.vercel/`; an override on `recommended.<name>` opts out.
- No MCP servers are recommended yet: the official Vercel plugin ships its own.
- Migration: run `/standard:apply`. A Vercel or UI repository gets the plugins and env above; others are unchanged. A Next.js app that does not deploy to Vercel records an override on `recommended.vercel`.

## 2.4.2 (2026-12-13)

Property tests for code with a law over every input.

- typescript skill: new "Property tests" section. When to write one (round trips, idempotence, invariants, a fast path against a reference) and when not to; with Effect, `it.prop` / `it.effect.prop` from `@effect/vitest` with the boundary's Schema as the input, so no new dependency; without Effect, `fast-check` in the repository's own devDependencies. Generated values are small by default, so bound the Schema or raise `size` when the law needs large values. A failing property is reproduced with its replay value, its shrunk input becomes an example test, and a property that fails only on some runs is a real counterexample, not a flaky test to delete.
- effect skill: the Tests line points to `it.prop`.
- Migration: none required.

## 2.4.1 (2026-12-13)

New gates start in observe mode, and commits can say how they were verified.

- Stop hook: `checkOnStop` and `proofOnStop` take `"observe"` besides `true` and `false`. Observe logs what the hook would have blocked to `standard-hooks.log` in the git dir, one JSON line each, and blocks nothing.
- Stop hook: new opt-in check `stampCommits` (`"observe"` or `"enforce"`, off by default). At the end of a turn, it lists unpushed, non-merge commits made since the session started (up to 20) whose message has no `Verified-by:` trailer, and in enforce mode asks Claude to add one: `/verify` with its evidence path, the commands that ran, or `none` with the reason. The SessionStart hook records the starting HEAD and time in the common git dir, so worktrees share it. A session without that record, or whose recorded HEAD no longer resolves, is never asked, and commits dated before the session started (an existing or merged-in branch) are left out. It asks once per HEAD, and the request rides along with a gate failure or proof request instead of replacing it. It runs at Stop, not before each commit, because a PreToolUse hook on shell commands keeps `/ship` from watching a pull request.
- Migration: none required. To adopt `stampCommits`, set it to `"observe"` first and read the log.

## 2.4.0 (2026-12-13)

Review rules now come from what went wrong, and each review checks only the ones a change triggers.

- Seeded `REVIEW.md` gains a `Reliability checklist`: items that say **when** a diff triggers them, what to **check**, and where they came from. It starts with six: stored types gaining fields, migrations, retries, acquired resources, config keys, and changes that loosen the rules themselves.
- `/standard:review`: a new step 6 checks only the checklist items whose trigger the diff matches, lists them, and blocks on a failed one.
- New skill `/standard:learn`: mines merged pull requests' review comments, reverts, fix-forwards and incidents. It proposes a rule only for a problem seen on at least two pull requests (or behind a revert or incident) that a diff can show, and prefers a lint rule or test when one could enforce it. Each candidate is tested against the change that caused the problem and against clean merged changes. It reads the last 90 days on every run and proposes deleting items that have been in REVIEW.md for 90 days and matched nothing; it lists seeded items instead of deleting them, since `/standard:apply` restores them. It opens one `standard: learn` pull request for a person to approve and never merges. The weekly drift run calls it after `/standard:drift`, whether or not anything drifted.
- Migration: run `/standard:apply` to add the `Reliability checklist` to `REVIEW.md`, keeping the repository's own rules.

## 2.3.0 (2026-12-13)

The standard seeds the rules Claude's review and pull-request tools read, so every repository starts with them.

- New seeded files, in `standard/templates/`: `REVIEW.md` (what counts as Important, what to always check, what to skip, a cap on nits, file and line for every claim) and `.claude/skills/steward/SKILL.md` (house rules for `/ship`, `/steward` and PR Steward: run the gate before pushing, pnpm only, never touch `repos/**` or loosen the standard, no sleeps or retries for flaky tests, stop after three pushes on one issue). `/standard:new` writes both, and `/standard:apply` adds them or the rules a repository's own copies lack. The repository owns them, so they are never drift.
- `/standard:review` reads `REVIEW.md` from the integration branch, never from the change, so a change cannot rewrite the rules that judge it.
- Migration: run `/standard:apply` to seed both files, then commit them yourself (`/ship` does not commit rule files). Code Review honours `REVIEW.md`'s skips and nit cap only when the default branch is protected, so ask a repository admin to protect it.

## 2.2.2 (2026-12-13)

- Stop hook: the proof bar names a verification skill at `.claude/skills/verify/`, the name verify 2.0 generates, and still finds a `verify-<app>` from verify 1.x. A repository with both uses `verify`.
- `/standard:review`: proves changed features with either name.
- Migration: none required. Run `/verify:maintain` to rename a `verify-<app>` skill to `verify`.

## 2.2.1 (2026-12-13)

The hooks work in cloud sessions, `/standard:review` converges, and the standard says what to do with a flaky test.

- New SessionStart hook: in a cloud session (`CLAUDE_CODE_REMOTE=true`) on a repository with no `node_modules`, it runs `pnpm install --frozen-lockfile`. The format, lint and Stop hooks act only with the repository's installed tools, so on a fresh cloud VM they did nothing and the gate never ran before a stop. A failed install is reported to Claude, not to the session. A local session is only told the hooks are idle. Off with `"hooks": { "installOnStart": false }`, for a repository whose own setup installs.
- `/standard:review`: a new step, Earlier rounds. When the change was reviewed before, it reviews only the diff since then, does not raise fixed or answered findings again, and after three rounds asks for a rethink instead of a fourth list. Findings are tagged Important, Nit or Pre-existing; a problem the change did not introduce never blocks, and a problem in several places is reported once with every location.
- `typescript` skill: a flaky test is a bug. Fix the cause; no sleeps, retries, longer timeouts or `.skip`. If the cause can't be found, delete the test and say why in the commit message.
- Migration: none required.

## 2.2.0 (2026-12-13)

The marketplace is now `phocal-engineering`, freeing `phocal` for a plugin for phocal's users, and the standard checks that a repository's settings use it.

- New check `claude.marketplace`: `.claude/settings.json` adds the `phocal-engineering` marketplace (`phocal-ai/claude-plugins`) and enables `standard@phocal-engineering`. An entry for the same repository under another name, and any plugin enabled from it or from the retired name `phocal`, is drift. Render writes the marketplace and `enabledPlugins` into the settings, so `/standard:new` and the fixtures take it from the standard.
- Migration, by hand, before anything else: Claude Code finds a marketplace only under the name its `marketplace.json` declares, so a repository still on `phocal` stops loading the plugin (its hooks and commands, `/standard:apply` included) until its settings change. In `.claude/settings.json`, rename the `phocal` key under `extraKnownMarketplaces` to `phocal-engineering`, and each `<plugin>@phocal` key under `enabledPlugins` to `<plugin>@phocal-engineering` (for example `verify@phocal`). Then run `/standard:apply` to move to 2.2.0. Each contributor runs `claude plugin install standard@phocal-engineering --scope project` (and the same for `verify`), and may drop the old one with `claude plugin marketplace remove phocal`. An organization owner renames the same keys in the server-managed settings, which the scheduled drift run and other cloud sessions use.

## 2.1.1 (2026-12-13)

The Stop hook holds changes to a proof bar, and `/standard:review` proves changed features in the running app when the repository has a verification skill from the new `verify` plugin.

- Stop hook: a failing gate's message now ends with the proof bar (adapted from Lauren Tan's pstack, MIT): a passing gate is not proof, so check the real thing and report what ran. When the gate passes and the repository has `.claude/skills/verify-*/`, the hook blocks once per state of the working tree with the proof bar, naming `/verify-<app>`. Off with `"hooks": { "proofOnStop": false }`.
- Hooks: `"checkOnStop": false` and `"formatOnEdit": false` now take effect. They were read with jq's `//`, which treats `false` as missing, so both hooks stayed on.
- `/standard:review`: a new step, Proof in the running app. With a verify skill, it looks for evidence for each mapped feature the change alters and drives the ones without it; a failed or impossible drive blocks.
- Migration: none required. To use the proof step, run `/verify:create` in the repository (enable `verify@phocal` beside `standard@phocal`).

## 2.1.0 (2026-12-13)

`/standard:new` starts a repository on the standard, and the rendered config now installs the Turborepo its `check` script runs.

- New command `/standard:new`: scaffolds a pnpm and Turborepo monorepo on Node 24 with the chosen profiles (`packages/core`, `packages/ui`, `apps/web` with Next.js and Tailwind as the profiles call for), the plugin enabled, the standard locked and a CI workflow, then installs, vendors the Effect source for the `effect` profile and runs the gate. `scripts/new.mjs` renders it from the standard and the starters in `scaffold/`, the same sources the plugin's fixtures run.
- Render: `turbo` (`^2.11.14`) as a devDependency and a `turbo.json` with the tasks the rendered `check` runs (`//#lint`, `typecheck`, `test`); a `standard` script (`node .claude/standard.mjs check`), which the rendered `check` now runs. Render keys seed config and are not drift, so no repository drifts.
- Migration: none required. A repository whose gate calls `turbo` without installing it adds it with `/standard:apply` (`pnpm add -D -w turbo`) and merges the rendered `turbo.json`.

## 2.0.0 (2026-12-13)

The `effect` profile now vendors the Effect source, pinned to the installed version, and one review command replaces the Effect-only one.

- `effect` profile: new check `source.effect`. `repos/effect/` must be a squashed `git subtree` of `Effect-TS/effect` at the tag of the installed `effect` version (`effect@<version>`), so Claude reads the real v4 source the `effect` skill points at. The check compares `repos/effect/packages/effect/package.json` with the version `pnpm-lock.yaml` resolves (else the installed copy, else an exactly pinned declared version) and skips a repository that does not depend on `effect`. The rendered `.oxlintrc.json` and `.oxfmtrc.json` ignore `repos/**`.
- Skills: `/standard:review` replaces `/standard:review-effect`. It reviews changes against the repository's declared standard: the drift check and gate first, then the `typescript` skill, the `effect` skill with the `effect` profile, and the repository's own rules; blocking problems only. The Effect checklist now lives only in the `effect` skill.
- Migration: in each repository on the `effect` profile, run `/standard:apply`. It adds the subtree as its own commit (`git subtree add --prefix=repos/effect https://github.com/Effect-TS/effect.git effect@<version> --squash`), adds `repos/**` to the oxlint and oxfmt ignores, and excludes it from vitest, tsconfig `include`, the pnpm workspace and turbo. A repository that already vendors Effect another way removes that copy first. A repository that cannot vendor records an override on `source.effect` with its reason. From now on, an Effect upgrade drifts until the subtree is pulled at the new tag: upgrade both in the same change.

## 1.0.0 (2026-12-13)

First version, taken from ot-gateway's configuration as of December 2026.

- Base: oxlint (type-aware, correctness and suspicious at error, perf at warn, 10 rules), oxfmt (no semicolons, double quotes, 120 columns, no trailing commas), TypeScript 7 strict with `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, vitest 5, Node 24, pnpm, npm and yarn denied to Claude Code.
- Profiles: `effect` (`@effect/tsgo` ~0.76 with 18 language-service diagnostics at error), `node` (NodeNext, `.ts` imports), `react`, `next`, `tailwind`.
- Migration: none, first version.

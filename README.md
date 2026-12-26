# claude-plugins

Claude Code plugins for phocal-ai repositories. One marketplace, `phocal-engineering` (named `phocal` before standard 2.2.0), with five plugins:

- **`standard`**: the engineering standard every repository follows (oxlint, oxfmt, TypeScript 7 with tsgo, the Effect language service, Effect 4 conventions) and the tools to apply it and keep it.
- **`verify`**: proof in the running app. It generates each repository's own `verify` skill, which launches the app, drives it the way a user does and keeps the evidence, and keeps that skill honest as the app changes.
- **`design`**: a design focus for UI work, built from ten upstream skills and two of our own: Anthropic's `frontend-design`, Emil Kowalski's `emil-design-eng`, `break-ui`, `prototype`, `review-animations`, `learn-taste` and `fix-layout-shift`, Vercel Labs' `ui-sdk`, and shadcn/ui's `shadcn` and `migrate-radix-to-base`, plus our `polish-pass` and `declutter`.
- **`vercel`**: a Vercel focus, Vercel Engineering's own agent skills for React and Next.js, React Native, Turborepo, deploying and auditing projects on Vercel, and UI and docs reviews.
- **`security`**: Cloudflare's security-audit skill for security questions, the diff review `/standard:review` runs, full audits, threat model drafts and a dependency check. With Anthropic's `security-guidance` and `claude-security`, it makes up the security setup (see [Security](#security)).

## How it works

1. **The plugin defines.** `plugins/standard/standard/standard.json` and its profiles state the standard as data: tool versions, scripts, lint rules, formatter options, tsconfig flags, Claude Code permissions. Skills carry what a config cannot say (Effect 4 patterns, type discipline).
2. **Claude applies.** In a repository, `/standard:apply` writes the repository's own config from the standard, installs the tools and records the version it applied.
3. **The repository owns.** Everything lands as ordinary committed files. CI and people without Claude use them unchanged. Nothing depends on this plugin at run time.
4. **Overrides are declared.** A repository differs from the standard only through `overrides` in `.claude/standard.json`, each with a reason.
5. **Drift is checked.** `.claude/standard.mjs check` runs offline in each repository's gate. A weekly run compares each repository with the newest standard and opens a pull request when it drifted.

## Start a new repository

`/standard:new` scaffolds a pnpm and Turborepo monorepo on Node 24 with the profiles you pick, already on the standard: config rendered from it, the plugin enabled in `.claude/settings.json`, the standard locked, a CI workflow, a `REVIEW.md` and a steward skill seeded from `plugins/standard/standard/templates/` (plus `DESIGN.md` and a `CLAUDE.md` pointing at it when the repository has a UI), and starter packages (`packages/core`, `packages/ui`, `apps/web` as the profiles call for). It installs, vendors the Effect source for the `effect` profile and runs the gate, which passes. The scaffold is generated from the standard and from the same starter sources the fixtures run (`plugins/standard/scaffold/`), and `fixtures/scaffold` is a scaffold with every profile, so CI proves a fresh repository passes its gate on every change.

## Install in a repository

Commit this to the repository's `.claude/settings.json`:

```json
{
  "extraKnownMarketplaces": {
    "phocal-engineering": { "source": { "source": "github", "repo": "phocal-ai/claude-plugins" }, "autoUpdate": true },
    "claude-plugins-official": {
      "source": { "source": "github", "repo": "anthropics/claude-plugins-official" },
      "autoUpdate": true
    }
  },
  "enabledPlugins": {
    "standard@phocal-engineering": true,
    "verify@phocal-engineering": true,
    "design@phocal-engineering": true,
    "vercel@phocal-engineering": true,
    "security@phocal-engineering": true,
    "security-guidance@claude-plugins-official": true
  }
}
```

Each contributor then runs once, in the repository:

```bash
claude plugin install standard@phocal-engineering --scope project
claude plugin install verify@phocal-engineering --scope project
claude plugin install design@phocal-engineering --scope project   # repositories with a UI
claude plugin install vercel@phocal-engineering --scope project   # repositories deployed on Vercel
claude plugin install security@phocal-engineering --scope project
claude plugin install security-guidance@claude-plugins-official --scope project
```

You rarely write the `design`, `vercel` and `security` lines yourself: the standard's recommended setup (`plugins/standard/standard/recommended.json`) maps what a repository is to the plugins, settings `env` and MCP servers it should turn on, and `/standard:apply` and `/standard:new` write them. A repository that deploys to Vercel (a `vercel.json` or `vercel.ts` at the root or in a workspace package, or the `next` profile) gets the official `vercel@claude-plugins-official` (Vercel product skills, `/deploy`, `/env`, `/status` and the Vercel MCP server) and ours, `vercel@phocal-engineering` (coding guidance and Turborepo), with the official plugin's telemetry off (`VERCEL_PLUGIN_TELEMETRY=off`). A repository with the `react`, `next` or `tailwind` profile gets `design@phocal-engineering`; one with a shadcn/ui `components.json` gets it too, plus the shadcn MCP server in `.mcp.json` (`npx shadcn@latest mcp`), which browses and installs registry components. A repository that depends on any `@ui-sdk/` package gets `design@phocal-engineering` as well, and no MCP server. A repository on Radix UI (`radix-ui` or any `@radix-ui/` package) gets an `INFO` line from the drift check pointing at Base UI as the target; it never fails the check. Every repository gets the security setup, Anthropic's `security-guidance@claude-plugins-official` and our `security@phocal-engineering`, and one with a scanner that writes SARIF (a `.github/workflows/codeql.yml`, `.github/codeql/`, `.semgrep.yml`, `.semgrep/` or `.snyk`, or `"security-triage"` listed in `.claude/standard.json`) also gets `claude-security@claude-plugins-official` (see [Security](#security)). `node .claude/standard.mjs recommended` lists what applies and why, and the drift check reports what is missing.

Then `/standard:apply`, and `/verify:create` once the app runs. A repository whose settings still name the old marketplace, `phocal`, does not load the plugins at all: rename the keys by hand as the 2.2.0 entry in `plugins/standard/CHANGELOG.md` says. From 2.2.0 on, the drift check reports settings that lack the marketplace or use a retired name. For cloud sessions, an owner adds the same two keys to the organization's server-managed settings in the claude.ai admin console (Organization settings > Claude Code > Managed settings).

## What the plugin holds

| Piece                  | What it does                                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `/standard:new`        | Scaffolds a new pnpm and Turborepo monorepo on the standard, with a gate that passes                                     |
| `/standard:apply`      | Sets a repository up, or moves it to a newer standard, following `CHANGELOG.md`; seeds `REVIEW.md` and the steward skill |
| `/standard:drift`      | Reports drift, stale overrides and a newer standard; in a scheduled run, opens the pull request                          |
| `/standard:override`   | Records a deliberate difference with its reason and review date                                                          |
| `/standard:learn`      | Proposes review rules from repeated review comments, reverts and incidents, prunes stale ones, in one PR for a person    |
| `effect` skill         | Effect 4 conventions, loaded when Claude works on Effect code                                                            |
| `typescript` skill     | Types as evidence and what the strict flags mean for code                                                                |
| `testing` skill        | First principles of testing, for any language: what to test, how to trust a check, how much is enough                    |
| `/standard:review`     | Reviews changes against the repository's declared standard and profiles, blocking problems only, plus a security pass    |
| SessionStart hook      | In a cloud session without `node_modules`, runs `pnpm install --frozen-lockfile` so the other hooks and the gate run     |
| PostToolUse hook       | Formats each edited file with the repository's oxfmt and returns oxlint's findings                                       |
| Stop hook              | Runs the repository's gate before a turn ends when the tree is dirty; with a verify skill, asks for the proof bar        |
| `scripts/standard.mjs` | `check`, `resolve`, `render`, `lock`; Node built-ins only, copied into each repository as `.claude/standard.mjs`         |
| `scripts/new.mjs`      | Writes the scaffold `/standard:new` installs: the rendered config plus the starters in `scaffold/`                       |

The hooks act only in a repository with `.claude/standard.json`, and only with that repository's installed tools. A fresh cloud VM has none, so the SessionStart hook installs them there; a local session without `node_modules` is told the hooks are idle.

## The `verify` plugin

A passing gate says the code compiles, lints and passes its tests. It does not say the feature works. The `verify` plugin makes "prove it in the app" a step any agent can run in a repository, adapted from the verification skills in Lauren Tan's [pstack](https://github.com/cursor/plugins/tree/main/pstack) (MIT; see `plugins/verify/NOTICE`).

| Piece              | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/verify:create`   | Writes the repository's own `.claude/skills/verify/`: Launch, Doctor, Drive, Evidence, Cleanup and Helpers sections (plus Faults when the app must survive them) from the real repository, plus a feature map that links features to formal invariants when the repository has them. Replaces a hand-written verify skill in place. Runs it three times end to end, fixes any flakiness and records launch and drive time budgets, before handing it over |
| `/verify:maintain` | Reads every mapped feature from source, drives every one live, and opens at most one PR that corrects the skill, adding fault journeys and invariant links the map lacks. Flags runs over twice their time budget. Reports broken features, never touches product code                                                                                                                                                                                    |

The generated `verify` skill is committed with the repository, so it works without this plugin. Its name is the one Claude Code looks for: a project skill named `verify` replaces the bundled `/verify`, and Claude Code's commit instructions have Claude run it before each commit that changes more than docs or tests. With the `standard` plugin, the Stop hook names it in the proof bar and `/standard:review` drives the features a change touches.

## The `design` plugin

Agents default to templated visuals, the wrong easing and components built against kind demo data. The `design` plugin bundles skills that push against each, and a way to keep the corrections, plus the skills for the primitive layer underneath: UI SDK's and shadcn/ui's own. All but `polish-pass` and `declutter` are vendored from upstream with attribution (see `plugins/design/NOTICE`; `frontend-design` and `ui-sdk` are Apache-2.0, Emil Kowalski's skills and shadcn/ui's are MIT); those two are ours, with ideas from the prompts collected at [aiforui.dev/prompts](https://aiforui.dev/prompts).

| Skill                   | From                                                                                   | What it does                                                                                                                                                                                                                 |
| ----------------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `frontend-design`       | [Anthropic](https://github.com/anthropics/skills/tree/main/skills/frontend-design)     | A distinctive visual direction for a new or restyled page, app or component: a token plan (color, type, layout) checked against the generic defaults before any code, then a self-critique                                   |
| `emil-design-eng`       | [Emil Kowalski](https://github.com/emilkowalski/skills)                                | Interaction polish and motion decisions: whether to animate at all, easing and duration, press and hover states, popover origin, springs, and a review table of common mistakes                                              |
| `break-ui`              | [Emil Kowalski](https://github.com/emilkowalski/skills)                                | Feeds a component realistic worst-case data (long names and emails, missing fields, counts of 0, 1 and 1,284, non-Latin text) behind a dev-only toggle, and reports each break with its fix                                  |
| `prototype`             | [Emil Kowalski](https://github.com/emilkowalski/skills)                                | Builds three to five genuinely different versions of one piece of UI behind a picker in an isolated route, waits for a pick, then promotes the winner and deletes the rest                                                   |
| `review-animations`     | [Emil Kowalski](https://github.com/emilkowalski/skills)                                | A strict review of animation and motion code: a before and after table with `file:line`, then an Approve or Block verdict against ten standards (easing, duration, origin, interruptibility, GPU, reduced motion)            |
| `learn-taste`           | [Emil Kowalski](https://github.com/emilkowalski/skills)                                | Turns a session's design corrections into rules with their why in `DESIGN.md` (or a lint check), proposing first and writing only what the person approves; the standard seeds `DESIGN.md` in repositories with a UI         |
| `fix-layout-shift`      | [Emil Kowalski](https://github.com/emilkowalski/skills)                                | Loads every page cold on a throttled network at phone and desktop widths, records each layout shift (on load and after interaction), fixes the cause and proves it with before and after video                               |
| `polish-pass`           | phocal-ai                                                                              | Uses a working page on five device sizes with touch, a slow network and the keyboard only, sizes loading skeletons to the real content, fixes what is broken at its source and shows before and after screenshots            |
| `declutter`             | phocal-ai                                                                              | Inventories a screen against its one job, proposes what to cut or merge and waits for approval, then re-spaces what is left on the project's spacing, type and color tokens                                                  |
| `shadcn`                | [shadcn/ui](https://github.com/shadcn-ui/ui/tree/main/skills/shadcn)                   | In a project with a `components.json`: reads the project's shadcn config, then adds, searches, composes and themes components with the shadcn CLI, following its composition and styling rules                               |
| `ui-sdk`                | [Vercel Labs](https://github.com/vercel-labs/ui/tree/main/packages/core/skills/ui-sdk) | Builds interfaces from UI SDK's headless components (React, Vue, Svelte, Solid, web components), builds missing ones from `@ui-sdk/core`, makes them agent-ready through the Agent Bridge and tests keyboard, focus and ARIA |
| `migrate-radix-to-base` | [shadcn/ui](https://github.com/shadcn-ui/ui/tree/main/skills/migrate-radix-to-base)    | Moves shadcn wrappers and hand-rolled Radix compositions to Base UI, one component at a time, keeping the project building                                                                                                   |

**Which primitives.** New UI starts on [UI SDK](https://ui-sdk.dev) (beta): a new repository, or a new component in a project with no primitive library, and `--base ui-sdk` in a new shadcn project. A project already on Base UI or React Aria keeps it. A Radix project moves to Base UI, not UI SDK, when its owners decide to (`/design:migrate-radix-to-base`); until then `/standard:drift` lists it as information, never as drift. UI SDK's Agent Bridge is a library API (`createAgent`, plus WebMCP in browsers that offer it), not an MCP server, so it is in the `ui-sdk` skill rather than the recommended setup.

Claude picks them up on its own when the work matches, or run them as `/design:frontend-design`, `/design:emil-design-eng`, `/design:break-ui`, `/design:prototype`, `/design:review-animations`, `/design:learn-taste`, `/design:fix-layout-shift`, `/design:polish-pass`, `/design:declutter`, `/design:ui-sdk`, `/design:migrate-radix-to-base`; `shadcn` is not user-invocable and loads only for shadcn work, and `prototype`, `review-animations` and `learn-taste` run only when invoked. `break-ui` leaves its worst-case fixture in the repository as a regression case; in a repository with a `verify` skill, a drive can load that fixture to prove the fix in the running app. Emil Kowalski's full set (animation, gestures, performance and more) is a separate plugin: `/plugin marketplace add emilkowalski/skills`.

## The `vercel` plugin

We ship on Vercel and build with React and Next.js. The `vercel` plugin bundles all nine skills from Vercel's [agent-skills](https://github.com/vercel-labs/agent-skills) plus the `turborepo` skill from [vercel/turborepo](https://github.com/vercel/turborepo/tree/main/skills/turborepo), vendored with attribution (MIT; see `plugins/vercel/NOTICE`, and `plugins/vercel/CHANGELOG.md` for the few changes from upstream).

| Skill                           | What it does                                                                                                                                                                                                          |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vercel-react-best-practices`   | 70 React and Next.js performance rules in 8 categories, ordered by impact: waterfalls, bundle size, server performance, client data fetching, re-renders                                                              |
| `vercel-composition-patterns`   | Component APIs that scale: compound components, context providers, explicit variants in place of boolean props, React 19 changes                                                                                      |
| `vercel-react-view-transitions` | Page, route and shared-element animations with React's View Transition API, including in Next.js                                                                                                                      |
| `vercel-react-native-skills`    | React Native and Expo: list performance, animations, native modules                                                                                                                                                   |
| `deploy-to-vercel`              | Deploys the current project, as a preview unless production is asked for, and returns the link                                                                                                                        |
| `vercel-cli-with-tokens`        | The Vercel CLI with an access token instead of `vercel login`: deploys, environment variables, project setup, as in CI or a cloud session                                                                             |
| `turborepo`                     | Turborepo config and troubleshooting (`turbo.json`, task pipelines, caching and Remote Cache, filtering, CI) from the docs bundled in the installed `turbo` package, so the guidance matches the repository's version |
| `vercel-optimize`               | A cost and performance audit of a deployed project: collects Vercel metrics, usage and config first, then investigates only what they point at, and reports ranked, verified recommendations                          |
| `web-design-guidelines`         | Reviews UI code against Vercel's Web Interface Guidelines (accessibility, forms, focus, motion, copy) and reports `file:line` findings                                                                                |
| `writing-guidelines`            | Reviews docs and prose against Vercel's writing guidelines, fetched fresh on each run                                                                                                                                 |

Claude picks them up on its own when the work matches, or run them as `/vercel:<skill>`. `vercel-optimize` needs the Vercel CLI, a logged-in session and a linked project; `vercel-cli-with-tokens` works from a `VERCEL_TOKEN` instead; `deploy-to-vercel` links the project itself when it can. `web-design-guidelines` audits against a checklist; for a visual direction or motion taste, the `design` plugin's skills go further.

## Security

Four tools, each with one job, so no change is reviewed twice for the same thing:

| When                                  | Tool                                                                                           | What it does                                                                                                                                                                                                                                      |
| ------------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| While Claude writes code              | `security-guidance@claude-plugins-official` (Anthropic, every repository)                      | Pattern warnings on each edit, a model review of the diff at the end of each turn, an agentic review and a search for live keys on each commit. Automatic, through hooks. Needs Python 3.8+ and Claude credentials                                |
| At review, per change                 | `/standard:review` step 8, with the `security` plugin's diff review                            | One read-only pass over the change against the repository's threat model and the last audit's baseline. Observe mode by default: findings are listed, never block                                                                                 |
| On demand, before a release or weekly | `security` plugin (`security-audit` skill, Cloudflare)                                         | A full audit that writes `FINAL-REPORT.md`, SARIF and the baseline the diff review reads; a threat model draft; the dependency check against OSV advisories. Ask: "security audit this codebase", "write a threat model file for this repository" |
| Triage of scanner output              | `claude-security@claude-plugins-official` (Anthropic, beta, repositories with a SARIF scanner) | `/claude-security triage <file.sarif>` checks each finding of CodeQL, Semgrep or Snyk against the code; it can also scan the code or a change and suggest patches                                                                                 |

The built-in `/security-review` is not part of the setup: `/standard:review` runs the security pass with the threat model and baseline it lacks. Claude Security's GitHub Action reviews pull requests too, but it needs a model credential in the repository's secrets and runs the pull request's code, so it is never added by the standard: a repository's owners add it by hand from the plugin's `CI.md` if they want it.

`review.security` in `.claude/standard.json` sets the mode of the security pass: `"observe"` (the default) lists findings without blocking, `"enforce"` blocks on high and critical findings, `false` turns it off. Findings are leads from reading the code, not proof. Write the threat model first (its `Wanted`, `Not wanted` and `Validation` entries are what cut the noise), read a few weeks of findings, then enforce. Keep audit reports and baselines out of public places: they name defects that are not fixed yet.

The `security` plugin vendors the `security-audit` skill from [cloudflare/security-audit-skill](https://github.com/cloudflare/security-audit-skill) (MIT; see `plugins/security/NOTICE`, and `plugins/security/CHANGELOG.md` for the one change from upstream). A full audit runs many agents and costs real money (upstream measures 1 to 2.5 hours and $17 to $51 for a medium repository); the skill prints its plan and estimate and asks before it starts, and asks again before it sends package names to OSV.

## `.claude/standard.json`

```json
{
  "standard": "2.4.1",
  "profiles": ["base", "effect", "node"],
  "files": { "tsconfig": "tsconfig.base.json" },
  "gate": "pnpm check",
  "hooks": { "installOnStart": true, "formatOnEdit": true, "checkOnStop": true, "proofOnStop": true },
  "review": { "security": "observe" },
  "overrides": [
    {
      "path": "tsconfig.compilerOptions.exactOptionalPropertyTypes",
      "value": false,
      "reason": "Turned on package by package in #123",
      "review": "2027-03-01"
    }
  ],
  "additions": []
}
```

- `profiles`: `base` plus any of `effect`, `node`, `react`, `next`, `tailwind` (`plugins/standard/standard/profiles/`). The `effect` profile also requires the Effect source as a squashed `git subtree` at `repos/effect/`, at the tag of the installed version (`source.effect`), so Claude reads the real v4 code.
- `hooks`: `installOnStart`, `checkOnStop` and `proofOnStop` each default to `true`. `installOnStart` installs dependencies at the start of a cloud session that has no `node_modules`. `proofOnStop` asks for the proof bar after a passing gate, only in a repository with a `verify` skill. Set one to `false` only when the repository has its own hook for the same job. `checkOnStop` and `proofOnStop` also take `"observe"`: the hook logs what it would have blocked to `standard-hooks.log` in the git dir (`.git/` in a plain checkout) and blocks nothing, so a repository can review false positives before it enforces. `stampCommits` is off unless set to `"observe"` or `"enforce"`: at the end of a turn it asks each unpushed, non-merge commit made since the session started for a `Verified-by:` trailer (`/verify` with its evidence path, the commands that ran, or `none` with the reason), so `git log --grep` finds the commits nobody verified. It asks once per HEAD, and only in a session the SessionStart hook recorded, so a session already running when the plugin was installed is never asked.
- `recommended` (optional): names of recommended setups to turn on although no file or profile signals them, such as `["vercel"]` for a repository linked to Vercel only through a gitignored `.vercel/`, or `["security-triage"]` for one whose SARIF scanner the file signals miss. To turn one off where its signal is misleading (a Next.js app that deploys elsewhere), add an override on `recommended.<name>`.
- `review.security` (optional): the mode of `/standard:review`'s security pass, `"observe"` by default, `"enforce"` or `false` (see [Security](#security)).
- `overrides`: the only way to loosen the standard. A path as the drift check prints it, a reason, and an optional `review` date after which the weekly report lists it again. Stricter settings and scoped exceptions (an `overrides` block in `.oxlintrc.json`) are not overrides.
- `.claude/standard.lock.json` (the resolved standard) and `.claude/standard.mjs` (the checker) are written by `lock`: never edit them by hand.

## Keeping it current

| Run      | Where                            | When         | What                                                                                                             |
| -------- | -------------------------------- | ------------ | ---------------------------------------------------------------------------------------------------------------- |
| Upstream | `.github/workflows/upstream.yml` | Mondays      | Raises tool minimums to the newest npm releases, proves them on `fixtures/`, opens a PR here                     |
| Drift    | A Claude Code scheduled task     | Tuesdays     | Checks each repository against the newest standard; on drift, `/standard:apply` and a PR; then `/standard:learn` |
| Local    | Each repository's gate and CI    | Every change | `.claude/standard.mjs check` against the applied version, offline                                                |

## Changing the standard

Edit `standard.json`, a profile or `recommended.json`, bump the version in it and in `plugins/standard/.claude-plugin/plugin.json`, add a `CHANGELOG.md` entry with its migration note, then:

```bash
pnpm install && for dir in fixtures/*/; do (cd "$dir" && pnpm install); done
pnpm fixtures   # render the standard into the fixtures
pnpm check      # the checker's tests
```

CI fails when the fixtures differ from what the standard renders, or when a fixture's own gate fails. `fixtures/scaffold` is regenerated whole by `scripts/new.mjs`; the other fixtures take their sources from the starters in `plugins/standard/scaffold/`, so change starter code there.

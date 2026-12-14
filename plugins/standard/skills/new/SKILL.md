---
name: new
description: Start a new repository on the phocal-ai engineering standard from scratch, as a pnpm and Turborepo monorepo (Node 24) with the chosen profiles and a gate that passes. Use for "/standard:new", "set up a new repo", "scaffold a new project", "start a new monorepo on the standard".
disable-model-invocation: true
---

Create a new repository that starts on the standard: a pnpm and Turborepo monorepo whose config is what `/standard:apply` would write, with starter packages that pass the gate. The scaffold is generated from the standard (`${CLAUDE_PLUGIN_ROOT}/standard/`) and from the starters the plugin's own fixtures run in CI (`${CLAUDE_PLUGIN_ROOT}/scaffold/`), so it is never older than the plugin.

For an existing repository, use `/standard:apply` instead.

## 1. What to make

Settle three things, from the request or by asking once:

- **Name**: the root package name and the scope of its packages (`acme` gives `@acme/core`). Lowercase letters, digits, `.`, `_`, `-`.
- **Directory**: the current directory when it is empty (a `.git` alone is fine), otherwise `./<name>`. Never scaffold into a directory with files in it.
- **Profiles**: any of `effect`, `node`, `react`, `next`, `tailwind` (read each `$comment` in `${CLAUDE_PLUGIN_ROOT}/standard/profiles/`). A service or library is usually `effect`; a web app `next` and `tailwind`; both together is fine.

What each profile adds:

| Profiles                  | Packages                                                                          |
| ------------------------- | --------------------------------------------------------------------------------- |
| `effect`, `node`, or none | `packages/core`: a library Node runs from `.ts` (an Effect service with `effect`) |
| `react`                   | `packages/ui`: a React component library on UI SDK (`@ui-sdk/react`, beta)        |
| `next` (brings `react`)   | `apps/web`: a Next.js app that uses `@<name>/ui`                                  |
| `tailwind` with `next`    | Tailwind CSS in `apps/web`; oxfmt sorts class lists either way                    |

A core package always comes with `node`, and `next` always with `react`; the scaffold adds them and says so.

UI SDK (Vercel Labs' headless components) is the primitive layer for new UI. `packages/ui` depends on `@ui-sdk/core` and `@ui-sdk/react` at one exact beta version, and its starter `Button` wraps UI SDK's; `apps/web` imports `@ui-sdk/core/layer.css` first in its global stylesheet. Build further components from UI SDK with the design plugin's `ui-sdk` skill. For shadcn/ui on top, run `npx shadcn@latest init --base ui-sdk` in `packages/ui` (the design plugin's `shadcn` skill). Use another primitive library only when the person asks for it.

The scaffold also writes the recommended setup for those profiles (`${CLAUDE_PLUGIN_ROOT}/standard/recommended.json`): with `next`, both Vercel plugins (`vercel@claude-plugins-official` and `vercel@phocal-engineering`) with `VERCEL_PLUGIN_TELEMETRY` off; with `react`, `next` or `tailwind`, `design@phocal-engineering` (the `ui-sdk` setup asks for it too, from the `@ui-sdk/*` dependencies); always, the security setup (`security-guidance@claude-plugins-official` and `security@phocal-engineering`), so every scaffold also adds the `claude-plugins-official` marketplace. A `next` app that will not deploy to Vercel records `/standard:override` on `recommended.vercel` after the scaffold.

## 2. Scaffold

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/new.mjs --dir <dir> --name <name> --profiles <profiles, comma-separated>
```

It writes the root config rendered from the standard (`package.json` with turbo and the standard's tools, `pnpm-workspace.yaml`, `turbo.json`, `.oxlintrc.json`, `.oxfmtrc.json`, `tsconfig.base.json`, `.editorconfig`, `.nvmrc`, `.gitignore`, `.gitattributes`, `README.md`, a CI workflow that runs the gate), `.claude/settings.json` with the plugin, the recommended setup and the standard's permissions, `.claude/standard.json`, the seeded `REVIEW.md` and `.claude/skills/steward/SKILL.md` (the review and pull-request house rules the repository then owns), with the `react` profile also `DESIGN.md` (the design rules `/design:learn-taste` fills in) and a `CLAUDE.md` that points agents at it, and the starter packages. It then locks the standard, so `.claude/standard.lock.json` and `.claude/standard.mjs` are in place. It installs nothing and runs no git.

## 3. Install and commit

```bash
cd <dir>
git init -b main            # skip when it is already a repository
pnpm install
pnpm format
git add -A && git commit -m "Scaffold <name> on the phocal-ai standard <version>"
```

The starters pin the versions the plugin's fixtures prove (for example `effect`, which must stay within what `@effect/tsgo` supports, and UI SDK's exact beta). Raise them later as their own change, not here.

## 4. Vendor the Effect source (`effect` profile)

`node .claude/standard.mjs check` now reports one drift, `source.effect`, naming the tag. Add it as its own commit, with a clean tree:

```bash
git subtree add --prefix=repos/effect https://github.com/Effect-TS/effect.git effect@<version> --squash
```

The scaffold already keeps `repos/` out of lint, format, the workspace, turbo, every tsconfig and vitest, and marks it `linguist-generated`. Never edit files under `repos/`. If the person does not want the source vendored, record it with `/standard:override` on `source.effect`, with their reason.

## 5. Verify

```bash
pnpm check
```

It runs the format check, the standard's drift check, then lint, typecheck and test through turbo. It must pass on a fresh scaffold; a failure is a bug in this plugin: report it with the output rather than working around it. This is the end state `/standard:apply` leaves (its steps 4 and 5), so there is nothing more to apply.

## 6. Hand over

Tell the person the directory, the profiles, the packages and the commits, and that the starter code (`Greeter`, `greet`, `Badge`, `Button`, the page) is there to be replaced. Next steps they may want:

- A GitHub repository: only when they ask, `gh repo create <owner>/<name> --private --source . --push`.
- Each contributor runs `claude plugin install standard@phocal-engineering --scope project` once, and the same for each other plugin `.claude/settings.json` enables; the settings already enable them.
- CI runs once the repository is on GitHub (`.github/workflows/ci.yml`); to require it, add its `check` job to the branch protection.

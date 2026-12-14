---
name: apply
description: Set up or update a repository to the phocal-ai engineering standard (oxlint, oxfmt, TypeScript 7 with tsgo, the Effect language service, the Claude Code gates). Use for "/standard:apply", "adopt the standard", "set up oxlint and oxfmt here", "update to the latest standard", or when the drift check reports drift.
disable-model-invocation: true
---

Bring the current repository to the standard this plugin ships, as one reviewable change the repository owns. The plugin defines; the repository commits its own config. Never add a runtime dependency on the plugin.

The plugin's files are under `${CLAUDE_PLUGIN_ROOT}`. The script is `${CLAUDE_PLUGIN_ROOT}/scripts/standard.mjs`, the standard is `${CLAUDE_PLUGIN_ROOT}/standard/`, and `${CLAUDE_PLUGIN_ROOT}/CHANGELOG.md` says what changed between versions and how to migrate.

## 1. Declaration

Read `.claude/standard.json`. If it is missing, write one:

```json
{
  "profiles": ["base"],
  "files": {},
  "gate": "pnpm check",
  "hooks": { "installOnStart": true, "formatOnEdit": true, "checkOnStop": true, "proofOnStop": true },
  "review": { "security": "observe" },
  "overrides": [],
  "additions": []
}
```

- `profiles`: `base` plus each that fits (`ls ${CLAUDE_PLUGIN_ROOT}/standard/profiles`): `effect` when the code uses Effect, `node` when Node runs `.ts` sources directly, `react`, `next`, `tailwind`. Read each profile's `$comment`. Ask the person only when the code does not settle it.
- `recommended` (optional): setups from `${CLAUDE_PLUGIN_ROOT}/standard/recommended.json` to turn on although no committed signal names them. Add `"vercel"` when the repository is linked to Vercel only through a `.vercel/` directory (usually gitignored, so the check cannot see it) or the person says it deploys there. Add `"security-triage"` when the repository runs a scanner that writes SARIF (CodeQL, Semgrep, Snyk, Trivy and the like) whose config is not one of the files that setup looks for.
- `review.security`: the security pass of `/standard:review`. Start at `"observe"`; the owners move it to `"enforce"` once they have read its findings for a few weeks, or set `false` to turn it off.
- `files`: only for a path that differs from the default (`package.json`, `tsconfig.base.json`, `.oxlintrc.json`, `.oxfmtrc.json`, `.claude/settings.json`), for example `"tsconfig": "config/typescript-config/base.json"`.
- `gate`: the one command that runs format check, lint, typecheck and tests.
- `hooks`: set one to `false` only when the repository has its own hook for the same job; say which in the change's description. To bring in `checkOnStop`, `proofOnStop` or `stampCommits` gradually, set it to `"observe"` first, review `.git/standard-hooks.log` after a week or two, then remove the key (or set `"enforce"` for `stampCommits`).

## 2. Where the repository stands

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/standard.mjs check --standard ${CLAUDE_PLUGIN_ROOT}/standard
node ${CLAUDE_PLUGIN_ROOT}/scripts/standard.mjs render --standard ${CLAUDE_PLUGIN_ROOT}/standard
```

`check` lists every difference by path. `render` prints the config the standard implies, including the recommended setup that applies. `node ${CLAUDE_PLUGIN_ROOT}/scripts/standard.mjs recommended --standard ${CLAUDE_PLUGIN_ROOT}/standard` lists which recommended setups apply and which signal matched. If the repository already applied an older version (`standard` in the declaration), read the CHANGELOG entries since then first and follow their migration notes.

## 3. Close each difference

Work through the drift list. For each path, change the repository's own config to match, merging rather than replacing:

- **Keep what is the repository's**: `ignorePatterns`, scoped `overrides` blocks in `.oxlintrc.json`, extra rules, `paths`, `include`, per-app tsconfigs, extra scripts and hooks. Stricter than the standard is always fine.
- **Tools**: add or raise devDependencies with `pnpm add -D -w <name>@<range>` (or the catalog entry when the repository uses `catalog:`), then `pnpm install`.
- **Turborepo**: the rendered `check` runs `turbo run //#lint typecheck test`. When the repository's gate uses turbo, install the rendered `turbo` range at the root and merge the rendered `turbo.json` into the repository's own (keep its tasks; the root `lint` task must be registered as `//#lint`). A single-package repository can keep a gate without turbo, such as `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm standard`.
- **Switching tools** (ESLint to oxlint, Prettier to oxfmt): port the repository's custom rules first (oxlint JS plugins load ESLint-style rules through `jsPlugins`), make the formatter switch its own commit, add that commit to `.git-blame-ignore-revs`, and remove the old tool's config and packages in the same change.
- **A difference that must stay**: do not force it. Record it with `/standard:override`, which needs a reason the person agrees with. Typical: a flag whose fix is a separate project, such as `exactOptionalPropertyTypes` in a large codebase, with a `review` date.
- **Vendored sources** (`source.*`, the `effect` profile's `source.effect`): the upstream repository as a squashed `git subtree` at the tag of the version the repository installs. The drift line names the tag and the prefix; when it cannot name the version (a range with no lockfile and no install), run `pnpm install` first and check again. With a clean tree, as its own commit:

  ```bash
  git subtree add  --prefix=repos/effect https://github.com/Effect-TS/effect.git effect@<version> --squash   # first time
  git subtree pull --prefix=repos/effect https://github.com/Effect-TS/effect.git effect@<version> --squash   # a new version
  ```

  `pull` needs the earlier squash commit in history, so in a shallow clone run `git fetch --unshallow` first; if the copy was added another way, remove `repos/effect` in one commit and `add` again. Keep the copy out of everything that is not reading: add `repos/**` to `ignorePatterns` in `.oxlintrc.json` and `.oxfmtrc.json` (a freshly rendered config has it, an existing one does not, and the check does not report it); also exclude it from vitest (`test.exclude`), from every tsconfig (out of `include`, or in `exclude` when `include` is absent or wide), from `pnpm-workspace.yaml` packages and turbo, and mark it `repos/** linguist-generated` in `.gitattributes` so reviews collapse it. Never edit files under `repos/`. A repository that cannot vendor (size, licence review) records it with `/standard:override` on `source.effect`, with its reason.

- **Review and steward rules**: the standard seeds two files that the repository then owns, and neither is ever drift. `REVIEW.md` at the root tells Code Review, local `/code-review` and `/standard:review` what counts as Important and what to skip. `.claude/skills/steward/SKILL.md` gives `/ship`, `/steward` and PR Steward the house rules for looking after pull requests. Copy each from `${CLAUDE_PLUGIN_ROOT}/standard/templates/` (`REVIEW.md`, `steward/SKILL.md`) when the repository has none. When it has one, add only the template's rules it lacks and keep its own. Commit them yourself: `/ship` will not commit rule files. Code Review honours `REVIEW.md`'s skips and nit cap only on a protected default branch; if the branch is not protected, say so in the report.
- **Design rules** (a repository with the `react` profile): the standard also seeds `DESIGN.md` at the root, the repository's own design rules that the design plugin's `/design:learn-taste` adds to from a person's corrections. It is owned and never drift, like `REVIEW.md`. Copy it from `${CLAUDE_PLUGIN_ROOT}/standard/templates/DESIGN.md` when the repository has none; when it has one, keep it as it is. Agents read it only when something points them at it, so make sure the `CLAUDE.md` (or `AGENTS.md`, when the repository uses that instead) has the line `Before building or changing UI, read DESIGN.md.`; add the line when it is missing, and create `CLAUDE.md` with only that line when the repository has neither.
- **Claude settings**: merge the `permissions.deny` entries into `.claude/settings.json`. If the repository's settings run its own copy of the plugin's two hooks (`format-and-lint`, `verify-before-stop`), remove those entries; the plugin runs them now. Make sure the settings add the marketplace under its current name and enable the plugin, and remove any entry for the same repository under another name along with the plugins enabled from it (the marketplace was named `phocal` before 2.2.0; `claude.marketplace.*` and `claude.enabledPlugins.*` drift lines name them). Keep other plugins the repository enabled from the old name, such as `verify`, by re-enabling them under the new name:

```json
{
  "extraKnownMarketplaces": {
    "phocal-engineering": { "source": { "source": "github", "repo": "phocal-ai/claude-plugins" }, "autoUpdate": true }
  },
  "enabledPlugins": { "standard@phocal-engineering": true }
}
```

- **Recommended setup** (`recommended.*` drift lines): for each setup that applies (`recommended.json`: a Vercel repository, a UI repository, a shadcn repository, a UI SDK repository), merge what `render` prints into the repository's files. Enable its plugins and add their marketplaces in `.claude/settings.json` (`claude-plugins-official` is Anthropic's official marketplace, `anthropics/claude-plugins-official`), set its `env` keys there, and add its MCP servers to `.mcp.json` at the root. Keep the repository's own plugins, env and servers. A Vercel repository gets `vercel@claude-plugins-official` and `vercel@phocal-engineering` with `VERCEL_PLUGIN_TELEMETRY` set to `off`. A repository with a `components.json` (shadcn/ui) gets `design@phocal-engineering` and the `shadcn` MCP server in `.mcp.json`. The server reads `components.json` from the repository root; when that file is only in a workspace package, write the entry as `"command": "sh", "args": ["-c", "cd <package dir> && npx shadcn@latest mcp"]` instead (with several, pick the package the UI components live in); contributors approve the server once, on their next session. A repository that depends on any `@ui-sdk/` package gets `design@phocal-engineering` (its `ui-sdk` skill); UI SDK's Agent Bridge lives in the app's code, so there is no MCP server to add. An `INFO` line from the check (`advisory.radix`) is not part of the apply: never migrate Radix code here; it is the owners' decision, made with the design plugin's `migrate-radix-to-base` skill. Every repository gets `security-guidance@claude-plugins-official` and `security@phocal-engineering`; one with a SARIF scanner also gets `claude-security@claude-plugins-official`. Never add Claude Security's GitHub Action or any other security workflow from here: it needs a model credential in the repository's secrets and a decision by its owners, so mention it in the change's description as an option (the plugin's `CI.md`). When a signal is misleading, such as a Next.js app that deploys somewhere else, ask the person and record `/standard:override` on `recommended.<name>` with their reason. The description lists the plugins turned on, so each contributor knows to accept them on their next session.

## 4. Lock and verify

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/standard.mjs lock --standard ${CLAUDE_PLUGIN_ROOT}/standard
node .claude/standard.mjs check
```

`lock` writes `.claude/standard.lock.json` (the resolved standard), copies the checker to `.claude/standard.mjs` and records the version. Then add the offline check to the gate, so a hand edit that breaks the standard fails like a test: a `standard` script (`node .claude/standard.mjs check`, rendered with the other scripts) that the gate runs.

Run the gate. It must pass. A failure the new config surfaces (a new lint finding, a new Effect diagnostic) is fixed in the code when the fix is small and clear; otherwise it becomes an override with its reason, and the description says so.

## 5. Hand over

Follow the repository's own rules for branches, commits and pull requests (its CLAUDE.md). The description lists: the standard version and profiles, each change grouped by tool, every override added with its reason, and anything the person must do (a secret, a setting).

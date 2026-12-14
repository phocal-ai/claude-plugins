# Changelog

## 1.4.0 (2026-12-14)

Layout shift, a polish pass and a declutter pass.

- New skill `fix-layout-shift` (with `CATALOG.md`) from Emil Kowalski's [skills](https://github.com/emilkowalski/skills) (MIT), at the commit the plugin already pins ([`8660ace`](https://github.com/emilkowalski/skills/commit/8660acef2380863cd8a6f40febd208e4f396d0d2)): loads every page cold on a throttled network at phone and desktop widths with a Playwright harness, records each layout shift on load and after interaction, fixes the cause and proves it with before and after video.
- New skill `polish-pass`, phocal-ai's own: goes through a working page at five device sizes with touch, on a slow network and with the keyboard only, sizes loading skeletons to the measured content, fixes what is broken at its source and reports each fix with before and after screenshots.
- New skill `declutter`, phocal-ai's own: inventories a screen against its one job, proposes what to cut or merge and stops for approval, then re-spaces what remains on the project's spacing, type and color tokens (a 4px spacing scale, four to six type steps and at most five color tokens when the project has none).
- `polish-pass` and `declutter` take ideas from the prompts collected at [aiforui.dev/prompts](https://aiforui.dev/prompts) (polish at several widths, keyboard only, sizing skeletons to the real UI, cutting extra words and agent clutter, rebuilding on a scale). They are written from scratch; no text is copied.

Changes from upstream:

- `fix-layout-shift`: the description adds "from Emil's full plugin" after `animation-performance`, which this plugin does not bundle. `SKILL.md` carries the "modified" comment below its frontmatter.

## 1.3.0 (2026-12-14)

Three more skills from Emil Kowalski's [skills](https://github.com/emilkowalski/skills) (MIT), at the same commit as `emil-design-eng` and `break-ui` ([`8660ace`](https://github.com/emilkowalski/skills/commit/8660acef2380863cd8a6f40febd208e4f396d0d2)). Each runs only when invoked, as upstream sets it (`disable-model-invocation`).

- `prototype` (with `PICKER.md`): builds three to five genuinely different versions of one piece of UI behind a picker in an isolated route or a standalone HTML file, waits for the person to pick, then promotes the winner and deletes the prototype surface.
- `review-animations` (with `STANDARDS.md`): a strict review of animation and motion code, a before and after table with `file:line`, then an Approve or Block verdict.
- `learn-taste`: turns a session's design corrections into rules with their why in `DESIGN.md`, a project skill or a lint check. It proposes, then writes only what the person approves. The standard (2.9.0) seeds `DESIGN.md` in repositories with the `react` profile.

Changes from upstream:

- `prototype`, `review-animations` and `learn-taste`: each description adds when to use the skill, so the shipped-skills check in CI passes. Each `SKILL.md` carries the "modified" comment below its frontmatter.
- `review-animations`: the pointers to `../choreograph/SKILL.md` (in `SKILL.md` and `STANDARDS.md`) name the `choreograph` skill in `emilkowalski/skills` instead, since this plugin does not bundle it.
- `prototype`: says that `improve-animations` and `pick-ui-library` are in Emil's full plugin, and that phocal-ai repositories start new UI on UI SDK unless they already have a primitive library.
- `learn-taste`: in Phase 4, notes the `DESIGN.md` the standard seeds and keeps review rules in `REVIEW.md`, which `/standard:learn` maintains.
- `break-ui`: now that `prototype` and `review-animations` are bundled, the 1.0.0 change that pointed them at upstream is dropped, and the skill is as upstream wrote it (no "modified" comment).

## 1.2.0 (2026-12-14)

UI SDK becomes the default primitive layer for new UI, and Radix projects get a way to Base UI.

- New skill `ui-sdk` from [Vercel Labs' UI SDK](https://github.com/vercel-labs/ui/tree/main/packages/core/skills/ui-sdk) (Apache-2.0), at commit [`21c2516`](https://github.com/vercel-labs/ui/commit/21c25165af8272747d029c06a98a1269ea0db729), with the repository's `LICENSE` as `LICENSE.txt`: building interfaces from UI SDK's headless components in React, Vue, Svelte, Solid or web components, building missing components from `@ui-sdk/core`, making an interface agent-ready through the Agent Bridge (`createAgent`, agent tools, WebMCP) and testing it. UI SDK is in beta (`0.1.0-beta.25` today).
- New skill `migrate-radix-to-base` from [shadcn/ui](https://github.com/shadcn-ui/ui/tree/main/skills/migrate-radix-to-base) (MIT), at the same commit as `shadcn` ([`c666d3c`](https://github.com/shadcn-ui/ui/commit/c666d3cf934de461faf5ebfb24717cf06ab3bbd5)), copied unchanged: migrates shadcn wrappers and hand-rolled Radix compositions to Base UI, component by component.
- The phocal-ai default: a new repository or a new component in a project with no primitive library uses UI SDK (`--base ui-sdk` in shadcn). A project on Base UI or React Aria keeps it. A Radix project moves to Base UI, not UI SDK, only when the person asks. Nothing migrates on its own.

Changes from upstream:

- `ui-sdk`: the description says "Use when" where upstream says "Use whenever", so the shipped-skills check in CI passes, and adds the phocal-ai default to when it applies. A "phocal-ai default" section before "Read first" states the default. `SKILL.md` carries the "modified" comment below its frontmatter.
- `shadcn`: a "phocal-ai base" section after the introduction makes `--base ui-sdk` the base for new projects where upstream picks `base`, keeps existing projects on their base, and points Radix projects at `migrate-radix-to-base`. The "modified" comment now names it.

## 1.1.0 (2026-12-14)

New skill `shadcn` from [shadcn/ui](https://github.com/shadcn-ui/ui/tree/main/skills/shadcn) (MIT), at commit [`c666d3c`](https://github.com/shadcn-ui/ui/commit/c666d3cf934de461faf5ebfb24717cf06ab3bbd5): the shadcn CLI, theming, composition rules, registries and the shadcn MCP server, for any project with a `components.json`. Every file of the upstream skill is copied (rules, references, showcase assets, the coverage script, upstream's evals and its `agents/openai.yml`). When it loads, the skill runs `npx shadcn@latest info --json` to read the project's config, as upstream does; it is not user-invocable, so Claude loads it only for shadcn work. Its upstream `allowed-tools` line pre-approves `shadcn@latest` commands through npx, pnpm dlx and bunx while it is active, including `add` and `init`, which write files and install dependencies; it is kept as upstream wrote it.

Changes from upstream:

- `shadcn`: the description says "Use when working with shadcn/ui" where upstream says "Applies when", so the shipped-skills check in CI passes. `SKILL.md` carries the "modified" comment below its frontmatter.

Upstream's other skill, `migrate-radix-to-base`, is not vendored.

## 1.0.0 (2026-12-14)

First version. Three skills vendored from upstream (see `NOTICE` for commits and licenses):

- `frontend-design` from Anthropic's [skills](https://github.com/anthropics/skills/tree/main/skills/frontend-design) (Apache-2.0), with its `LICENSE.txt`.
- `emil-design-eng` and `break-ui` (with `CATALOG.md`) from Emil Kowalski's [skills](https://github.com/emilkowalski/skills) (MIT).

Changes from upstream:

- `frontend-design`: the description adds when to use the skill ("Use when building a new page, app or component, or restyling one, while its visual direction is still open"), so Claude picks it for the right work and the shipped-skills check in CI passes.
- `emil-design-eng`: the two pointers to `../choreograph/SKILL.md` name the `choreograph` skill in `emilkowalski/skills` instead, since this plugin does not bundle it.
- `break-ui`: the mentions of `prototype` and `review-animations` say those skills are in Emil's full plugin, not this one.
- Each changed `SKILL.md` carries a comment below its frontmatter saying it was modified.

To update a skill from upstream: copy the upstream files over the vendored ones, reapply the changes listed in every entry, record the new commit in `NOTICE`, and add an entry here.

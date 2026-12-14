# Changelog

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

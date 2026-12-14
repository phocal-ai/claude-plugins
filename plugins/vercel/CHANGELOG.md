# Changelog

## 1.1.0 (2026-12-14)

- Adds `turborepo` from Vercel's [turborepo](https://github.com/vercel/turborepo/tree/main/skills/turborepo) repository (MIT), vendored unchanged at commit `cb57649` (see `NOTICE`). It points Claude at the docs that ship inside the installed `turbo` package, so its guidance matches the repository's Turborepo version.

## 1.0.0 (2026-12-14)

First version. All nine skills in Vercel's [agent-skills](https://github.com/vercel-labs/agent-skills) (MIT), vendored at commit `18e8440` (see `NOTICE`):

- React and Next.js: `vercel-react-best-practices`, `vercel-composition-patterns`, `vercel-react-view-transitions`, `vercel-react-native-skills`.
- Vercel platform: `deploy-to-vercel`, `vercel-cli-with-tokens`, `vercel-optimize` (with its Node scripts, built-ins only).
- Reviews: `web-design-guidelines` (bundled, pinned rules) and `writing-guidelines` (fetches its rules from upstream on each run).

Changes from upstream:

- Directories are named after each skill's `name`, so Claude Code registers them under that name: `composition-patterns`, `react-best-practices`, `react-native-skills` and `react-view-transitions` gain the `vercel-` prefix their frontmatter already uses.
- `vercel-composition-patterns`, `vercel-react-native-skills`: the folded multi-line description is on one line, so the shipped-skills check in CI reads it.
- `vercel-react-best-practices`: "This skill should be used when" reads "Use when", so the shipped-skills check passes.
- `vercel-react-view-transitions`: the description names the `ViewTransition` component without angle brackets and says "Use when" in place of "Use this skill whenever".
- `vercel-optimize`: a note under the title says its `scripts/` and `lib/` paths are relative to `${CLAUDE_PLUGIN_ROOT}/skills/vercel-optimize`, since the audit runs from the app's directory, not the skill's.
- Each changed `SKILL.md` carries a comment below its frontmatter saying it was modified.

The vendored skills are excluded from oxfmt and oxlint so they stay diffable against upstream.

To update from upstream: copy each upstream skill over the vendored one (into its renamed directory), reapply the changes above, record the new commit in `NOTICE`, and add an entry here. `turborepo` comes from `vercel/turborepo` (`skills/turborepo`), not agent-skills: update it from there and record its commit separately.

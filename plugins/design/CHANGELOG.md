# Changelog

## 1.0.0 (2026-12-14)

First version. Three skills vendored from upstream (see `NOTICE` for commits and licenses):

- `frontend-design` from Anthropic's [skills](https://github.com/anthropics/skills/tree/main/skills/frontend-design) (Apache-2.0), with its `LICENSE.txt`.
- `emil-design-eng` and `break-ui` (with `CATALOG.md`) from Emil Kowalski's [skills](https://github.com/emilkowalski/skills) (MIT).

Changes from upstream:

- `frontend-design`: the description adds when to use the skill ("Use when building a new page, app or component, or restyling one, while its visual direction is still open"), so Claude picks it for the right work and the shipped-skills check in CI passes.
- `emil-design-eng`: the two pointers to `../choreograph/SKILL.md` name the `choreograph` skill in `emilkowalski/skills` instead, since this plugin does not bundle it.
- `break-ui`: the mentions of `prototype` and `review-animations` say those skills are in Emil's full plugin, not this one.
- Each changed `SKILL.md` carries a comment below its frontmatter saying it was modified.

To update a skill from upstream: copy the upstream files over the vendored ones, reapply the changes above, record the new commit in `NOTICE`, and add an entry here.

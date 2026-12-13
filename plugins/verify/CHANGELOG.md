# Changelog

## 1.0.0 (2026-12-13)

First version, adapted from Lauren Tan's [pstack](https://github.com/cursor/plugins/tree/main/pstack) (MIT, commit `67f6abc`): `create-verification-skill` as `/verify:create`, `maintain-verification-skill` as `/verify:maintain`, and the worked feature-map example unchanged.

Changes from pstack:

- Paths: the generated skill lives in `.claude/skills/verify-<app>/`, not `.cursor/skills/`.
- Subagents: the read-only source wave uses Claude Code's `Explore` agent, with "do not edit files" in each brief and a `git status` check afterwards. Driving stays with the main session.
- Harness: the generated drive recipe must be a shell command any agent can run (Playwright, tmux, HTTP), not an interactive browser tool only one session has.
- Evidence goes to one gitignored directory the skill names; long-lived processes record their PIDs so cleanup kills only what the run started.
- `/verify:create` refuses to write a second verify skill and points at `/verify:maintain`; it hands over as a pull request.
- In a repository on the phocal-ai standard, helpers pass the repository's gate, and `/standard:review` drives the features a change touches.

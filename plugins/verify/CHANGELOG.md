# Changelog

## 2.1.0 (2026-12-13)

- `/verify:create` records time budgets from the slowest of its three proof runs: launch in the generated skill's Launch section, each drive at the top of its feature file, with the machine they were measured on.
- `/verify:maintain` times runs against those budgets on the same kind of machine. A run over twice its budget is re-timed once, and if still over it is a finding: a harness step to fix, or a slower app reported as a product gap. A budget is lowered when the slowest run is under half of it, never raised to fit a slow run, and raised only for a deliberate change, with the reason in the PR.
- Migration: none required. `/verify:maintain` adds missing budgets from that pass's timings.

## 2.0.0 (2026-12-13)

- The generated skill is now `.claude/skills/verify/` with `name: verify`, not `verify-<app>`. Claude Code gives that name special treatment: a project skill named `verify` replaces the bundled `/verify`, and Claude Code's commit instructions tell Claude to run it before each commit that changes more than docs or tests (Claude Code v2.1.286 or later, and only while Claude may invoke it, so the skill sets no `disable-model-invocation`). A `verify-<app>` skill got neither.
- `/verify:create` treats a `verify` skill the bundled `/verify` recorded, with no feature map, as hand-written and replaces it. It leaves a `run-<name>` skill from `/run-skill-generator` in place and carries its launch steps into Launch.
- Migration: `/verify:maintain` renames a `verify-<app>` skill with `git mv` to `.claude/skills/verify/`, sets `name: verify` and updates references in the same PR. `/verify:create` does the rename as its own PR when it finds one.

## 1.2.0 (2026-12-13)

- `/verify:create` proves the generated skill can be trusted before handing it over: after the first end-to-end run, it drives the same feature twice more from a fresh launch, and all three runs must reach the same end state. A flaky drive is fixed at its cause, never with a fixed sleep or a retry. The skill's Launch section records how long launch and one drive take. Drives wait on stated conditions, not sleeps.
- `/verify:maintain` treats a drive that passes on one run and fails on the next as flaky, never clean, and tells a harness race (fixed in the skill) from intermittent product behavior (a product gap).

## 1.1.0 (2026-12-13)

- `/verify:create` finds a hand-written verification skill (a `verify` or `smoke` skill, a `verify-*` with no feature map, or a recipe in CLAUDE.md or AGENTS.md) and replaces it in place. It carries the old skill's knowledge into the new one and updates every reference, so a repository never has two. A skill under `.claude/skills/` moves with `git mv`. A CLAUDE.md or AGENTS.md recipe becomes a one-line pointer. A skill in another tool's directory, or an unclear match such as a launch-only or test-runner skill, gets a question first. Before, it only looked for `verify-*` and would write a second skill beside the old one.
- Faults: the interview asks what the app has to survive. When it should survive something, launch prefers dependencies as separate processes the run owns, the generated skill gets a Faults section and a `fault` helper subcommand, and the map gets at least one fault journey.
- Invariants: when the repository states rules formally (TLA+, Alloy, P, simulation or property invariants), feature files name the rules their drives spot-check, and the map README gets an `Invariants` section. A drive that shows a rule broken is a product gap.
- `/verify:maintain` adds a fault journey or an `Invariants` section when a map lacks them, heals every fault before the next drive, checks that mapped rules still exist in the spec, and points at `/verify:create` when it finds only a hand-written skill.

## 1.0.0 (2026-12-13)

First version, adapted from Lauren Tan's [pstack](https://github.com/cursor/plugins/tree/main/pstack) (MIT, commit `67f6abc`): `create-verification-skill` as `/verify:create`, `maintain-verification-skill` as `/verify:maintain`, and the worked feature-map example unchanged.

Changes from pstack:

- Paths: the generated skill lives in `.claude/skills/verify-<app>/`, not `.cursor/skills/`.
- Subagents: the read-only source wave uses Claude Code's `Explore` agent, with "do not edit files" in each brief and a `git status` check afterwards. Driving stays with the main session.
- Harness: the generated drive recipe must be a shell command any agent can run (Playwright, tmux, HTTP), not an interactive browser tool only one session has.
- Evidence goes to one gitignored directory the skill names; long-lived processes record their PIDs so cleanup kills only what the run started.
- `/verify:create` refuses to write a second verify skill and points at `/verify:maintain`; it hands over as a pull request.
- In a repository on the phocal-ai standard, helpers pass the repository's gate, and `/standard:review` drives the features a change touches.

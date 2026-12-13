---
name: create
description: Generate this repository's own verification skill, `.claude/skills/verify/`, that launches the app, checks it is healthy, drives it the way a user does, captures evidence and cleans up, with a feature map of what to drive; then prove it end to end, three times. Any language, framework or surface (web, CLI, TUI, service, desktop). Replaces a hand-written verify skill in place, carrying its knowledge over. Covers fault journeys (a dependency down, then recovered) and links features to formal invariants (TLA+ and the like) when the repository has them. Use for "/verify:create", "make a verify skill for this repo", or when a repository has no scripted way to prove UI, CLI or service behavior.
disable-model-invocation: true
---

# Create a verification skill

Every serious repository needs a scripted way to drive the real app and prove behavior: launch it, exercise a feature the way a user would, and capture evidence. This skill generates that as a repository-local skill, `.claude/skills/verify/`, tailored to the repository and committed with it. The name matters: Claude Code treats a project skill named `verify` as the repository's verification recipe. It replaces the bundled `/verify`, and Claude Code's commit instructions tell Claude to run it before each commit that changes more than docs or tests. You write it for the next agent, not for a human: it will be read cold, mid-task, by an agent that has never seen the app.

## 0. Find what already exists

A repository has one verification skill. Before writing anything, look for one:

- **One from this plugin:** a `.claude/skills/verify/` with Launch and Drive sections and a `features/` map. Stop and point at `/verify:maintain` instead of writing a second one. One from verify 1.x lives at `.claude/skills/verify-<app>/`: rename it with `git mv` to `.claude/skills/verify/`, set `name: verify` in its frontmatter, update every reference to the old name, and open that as its own PR; then point at `/verify:maintain`.
- **A hand-written one:** any other skill or doc whose job is to run the app and check it end to end. Look in `.claude/skills/*/` (at the root and in package directories), `.agents/skills/*/` and `.cursor/skills/*/`, plus instructions in `CLAUDE.md` or `AGENTS.md` that read like a verify recipe. It might be a `verify` or `smoke` skill (including one the bundled `/verify` recorded, which has no feature map and may sit in a package directory in a monorepo), or a `verify-*` with no feature map. Replace it; don't add a second one beside it. Read it in full first: it holds knowledge the repository paid for, such as start commands, ports, readiness checks, the checks that matter and known traps. Every piece either carries into the new skill or is dropped for a stated reason. How to replace it depends on where it lives:
  - A skill directory under `.claude/skills/`: move it with `git mv` to `.claude/skills/verify/` so its history follows (skip the move when it already has that name). Once the new skill is written, remove the files it does not reference (old helpers, notes). If the directory is not tracked by git, ask before moving or removing anything in it.
  - A recipe in `CLAUDE.md` or `AGENTS.md`: carry its content into the new skill and replace the section with a one-line pointer to `/verify`. Never move or delete the file itself.
  - A skill in another tool's directory (`.agents/skills/`, `.cursor/skills/`): ask before moving it, since that tool loses it. If the person wants to keep it, leave it in place and make it point at the new skill.

  Then update every reference to the old path or name (CLAUDE.md, AGENTS.md, docs, settings). When the person invokes this skill, that is their go-ahead to replace a skill whose job is clearly to verify the app. Ask first when the match is less clear: several candidates, a skill that only launches the app or only runs the test suite (`start-dev`, `e2e`), or one that verifies something other than the app (a deploy check, a release smoke test).

- **Not a verification skill:** a `run-<name>` skill from `/run-skill-generator`. `/run` uses it, so leave it in place, carry its launch steps into Launch, and have Launch say it follows that recipe.

## 1. Interview the repository, not the person

Answer these from the codebase, and ask the person only what you cannot observe:

- **Surface:** what does a user actually touch? A web UI, a CLI or TUI, a desktop app, an API, a mobile app, a library? A repository can have several (in a monorepo, each `apps/*` may be one); pick the primary one and note the rest. One verify skill can cover several surfaces when they share a launch.
- **Run:** how does the app start locally? Prefer the repository's own documented dev command (package scripts, turbo tasks, Makefile, README quickstart). Note ports, env vars, seed data and auth.
- **Drive:** how can an agent interact with it programmatically? Existing harnesses first: Playwright or Cypress specs, expect scripts, PTY helpers, curl-able endpoints, a debug port. Only then pick a generic recipe: Playwright for web and Electron, a tmux session for a CLI or TUI, plain HTTP for services. The recipe must be a command any agent can run from a shell, in a cloud session or on a laptop; an interactive browser tool only one session has is not a harness.
- **Observe:** what evidence can be captured? Screenshots, ARIA snapshots, terminal transcripts, response bodies, logs, exit codes, database state.
- **Isolate:** can two instances run side by side (ports, data dirs, profiles)? If not, say so in the generated skill: refusing to double-drive a shared instance beats corrupting someone's session.
- **Faults:** what does the app have to survive in the field? A dependency that goes away (a broker, a database, a peer service, a device), a peer that restarts or answers late, a full disk, a bad config. Cause a disk or config fault only inside something the run owns (a scratch mount, its data dir, its config copy), never on the host or a shared file; if that isn't possible, don't cause it from the verify skill; note which of the repository's own checks covers it. If the app's job includes surviving them, drives need to cause them. Use an existing fault harness first (soak, chaos or failover scripts) when it targets only processes and files the run owns. If you can, launch the dependencies as separate processes this run owns, rather than as one all-in-one demo process, so a drive can take one down and bring it back.
- **Invariants:** does the repository state its rules formally? Examples: TLA+, Alloy or P specs, simulation or property-test invariants, or a documented list of rules. Collect the rules whose effect a user or client can see from outside, by their names in the source. A rule with nothing visible outside the code stays with its spec and tests.

If the checkout does not build or start as it is, fix that first (or report it precisely) before generating: a skill written against a broken base teaches wrong steps. When an irrelevant missing asset blocks startup (a static dir the API never serves, a sample config), the generated skill may create it, clearly marked as verification scaffolding, and remove it in cleanup.

## 2. Generate the skill

Write `.claude/skills/verify/SKILL.md` at the repository root with YAML frontmatter (`name: verify` and a `description` that names the app, the surface, and when to reach for it, such as "prove a change works in the running app"; without frontmatter the skill never registers; leave out `disable-model-invocation`, or Claude Code will not run it before commits) and these sections, each grounded in what the interview actually found, with no placeholders left:

- **Launch:** the exact command that starts the app for verification, and how to tell it is ready (a log line, a prompt, a health URL). Launch must reach a usable state from an empty data dir, including any migrations and seed data. Ready means usable, not just that a process answers: a database health check can pass while its init scripts are still running. Start long-lived processes in the background and record their PIDs where Cleanup finds them. For a short-lived CLI or TUI there is no server to keep alive: launch means build the binary (or install deps) once, then start each drive in its own isolated tmux session or PTY.
- **Doctor:** one read-only check that answers "is this instance worth driving?": process up, right version or build, port owned by this run, auth valid. An agent runs it first, and again whenever anything looks off.
- **Drive:** the harness recipe with real selectors and commands from this repository, not examples. Prefer stable handles (ARIA roles and accessible names, data attributes, prompt strings, route paths) over coordinates and tab order. Wait on a stated condition (an element visible, a log line, a port answering, a row present), never on a fixed sleep.
- **Evidence:** what to capture for a proof and where it goes. Name one directory, such as `.verify/<run-id>/`, and add it to `.gitignore`. State the proof standards: exercise the real user path, not internal setters or test-only endpoints; capture the action and the resulting state, not just the final screen; verify side effects (files written, rows inserted, messages sent) alongside what is visible; mocks only where a production boundary already isolates the external system. When the safe path is a dry run or test mode, verify what it actually skips by observing (files, network, git refs) rather than trusting its name: some dry runs still touch the network or open a browser.
- **Faults:** only when the interview found faults worth driving. For each one: the command that causes it, the command that heals it, and how to tell each has taken effect. A fault touches only processes and files this run launched, never a shared instance. Run Doctor after every heal before the next drive.
- **Cleanup:** how to tear down what the run created. Never kill by process name; kill the PIDs you recorded. Cleanup heals any fault still in place, then removes instances and scratch state, never the evidence: proof artifacts survive the teardown, in the directory Evidence names.
- **Helpers:** any script the skill ships lives in the skill's directory, is executable, and has its invocation shown in the skill body. A helper the reader has to reverse-engineer is not a helper. When drives repeat the same steps, prefer one small control script with subcommands (`launch`, `doctor`, `drive <feature>`, `fault <name> <on|off>` when there are faults, `cleanup`) over prose the agent retypes each run.

In a repository on the phocal-ai standard (`.claude/standard.json`), helpers are `.mjs` or shell, and the skill's directory must pass the repository's gate like any other code.

## 3. Seed the feature map

Create `.claude/skills/verify/features/README.md` plus one file per user-facing feature you can identify (aim for the top three to five to start, from routes, commands, menus or docs). Follow the shape in [`references/feature-map-example/`](references/feature-map-example/): a README index (baseline preconditions, driving conventions, proof and skip reporting, the feature entry contract, the list of features) and one file per feature.

Each feature file answers, from the user's point of view: what the feature is, how to reach it, how to drive it with the harness, and what observable end state proves it works. Its four H2s are `Sub-features`, `How to get to it (user POV)`, `Driving it with <harness>` and `Gotchas`. If the seed data lacks a precondition a journey needs, the journey reports a failure and the reason goes in that feature's `Gotchas`. Never weaken the journey to make it pass. The map is the repository's maintained verification source: a proof that drives one convenient entry point is incomplete when the map lists others.

Surviving a failure is a feature too. When the interview found faults, map at least one fault journey as its own feature: cause the fault, watch the app report it, heal it, and prove the end state (nothing lost, state recovered, the app says it is healthy again). If the dependency is shared or the run cannot launch it, record the journey as `verified-unreachable` with that prerequisite instead of driving it.

When the interview found invariants, link them:

- In each feature file, the `Sub-features` entries name the rules their drive spot-checks, using the spec's own names. Rule names are the one exception to keeping implementation details out of the map; say so in the README's feature entry contract.
- `Gotchas` says what the drive cannot show. A live drive is one run, so the formal checks stay the proof.
- The README index gets an `Invariants` section after `Features`, with three lists: each rule and the features that touch it, rules with no user-visible effect (left out on purpose), and rules nothing in the repository checks on the real code yet, noting which ones a live drive could reach.
- A drive that shows a rule broken is a product bug. Report it; don't weaken the drive.

If you replaced a hand-written skill, every check it ran belongs to a mapped feature, unless you dropped it for a stated reason.

## 4. Prove the generated skill before handing it over

Run its own instructions end to end once: launch, doctor, drive ONE mapped feature (one is enough; the map exists so later runs can cover the rest), capture evidence, clean up. When the map has a fault journey, drive that one: it exercises launch, fault, heal and doctor together. After cleanup, confirm the evidence still exists at the named location: a cleanup that eats the proof fails this step. Confirm nothing the run started is still running (the recorded PIDs, the ports). Fix what fails, and run the generated cleanup after every failed iteration too, so broken attempts do not strand processes and ports.

Then prove the skill can be trusted. Drive the same feature twice more, each time from a fresh launch through cleanup, for three runs in all. All three must reach the same end state. A drive that passes only sometimes is flaky. Find the cause, such as a readiness check that returns too early, a race on a selector, or state left over from the previous run, and fix it in the skill. Don't add a fixed sleep or retry until it passes. Record in the Launch section, under a `Budgets` line, the machine the runs took place on (cloud container or laptop, with its OS) and how long launch took on the slowest of the three runs; record the drive's time the same way at the top of that feature's file. Speed up whatever is slow. Agents run a slow verify skill less often, and stop trusting a flaky one. The budgets are a ratchet that `/verify:maintain` holds the skill to.

A generated skill that was never executed is a draft, not a deliverable. If you proved it in a stand-in for the real target (a cloud container in place of a laptop, a local stack in place of a remote one), list every setup step the stand-in did that the target will not. Those steps stay unverified until a run on the real target covers them.

## 5. Hand it over

Commit the skill on a branch and open a pull request, unless the person asked for something else. Report: the surface it drives, the feature you proved with the path to its evidence, the features the map lists, and any steps that stay unverified. If you replaced a hand-written skill, say what carried over and what you dropped and why; the PR description says the same.

Then point at `/verify:maintain` for keeping the map honest as the app changes. Suggest a cadence only if asked. From now on, "prove it in the app" is a step any agent can run in this repository: `/verify`, which Claude also runs before commits from the next session on, and `/standard:review` uses it when the repository is on the standard.

---

Adapted from `create-verification-skill` in [pstack](https://github.com/cursor/plugins/tree/main/pstack) by Lauren Tan, MIT License; see this plugin's `NOTICE`.

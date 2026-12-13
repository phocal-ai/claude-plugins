---
name: review-effect
description: Critical review of recent Effect code for Effect 4-native patterns (services, layers, typed errors, resources), checked against the installed Effect source. Use for "/standard:review-effect", "review the Effect code", "Effect review".
disable-model-invocation: true
---

Review the recent work in this conversation (or the diff against the integration branch if there is none) and give an honest, critical assessment as a senior engineer, focused on **Effect-native design**.

Check the code against the installed Effect source (`repos/effect/` when the repository vendors it, else `node_modules/effect/`), not against memory or online examples, which are often Effect 3. The conventions are in the `effect` and `typescript` skills of this plugin; the repository's own CLAUDE.md and rules add to them:

- **v4 spellings only.** `Context.Service` classes wired by an explicit `Layer.effect`; `Context.Reference` for defaulted values; `Result` / `Effect.result`; `Schema.decodeUnknownEffect`, `Schema.Literals`, `Schema.optionalKey`. `repos/effect/migration/v3-to-v4.md` maps every rename.
- **Services and layers.** Idiomatic construction; `Effect.fn("Name")` for named, traced functions.
- **Error channel.** Expected failures are `Schema.TaggedError`s in `E`, never thrown, translated by tag with `catchTag` / `catchTags`, not by branching on `_tag` in `Effect.catch` / `catchCause`. Nothing swallowed silently.
- **The v4 traps** in the `effect` skill: empty env strings, `Queue.takeAll` in a shutdown path, a per-entity layer without `Layer.fresh`, a static `_tag` read, a test reading `exit.cause.error`, `Schema.NumberFromString` on a wire value.
- **Resources.** Sockets and files acquired with `acquireRelease` or a scoped layer; release runs on every exit path, including interruption mid-reconnect.
- **The repository's own rules** (its CLAUDE.md, RULES.md or `.claude/rules/`): every rule there that the change touches.
- **No raw Promises** mixed into Effect code.
- Right combinator for the job; `Effect.gen` where it reads clearer.

Run the repository's typecheck first: the Effect language service (`@effect/tsgo`) already reports many of these, and anything it flags is a finding.

When docs are not enough, search the implementation: `repos/effect/LLMS.md` and `repos/effect/ai-docs/src/` when vendored, then the `effect` package's `src/`.

**Output: blocking problems only.**

- List only problems you would block the merge for. For each: `file:line`, why it is wrong, and how to show it fails (an input, a test, or a command).
- Check each finding against the code before listing it; drop anything you cannot point at. Mark anything you could not confirm and say where you looked.
- Non-blocking suggestions go in one short trailing list of at most five items. If nothing blocks, say so in one line.

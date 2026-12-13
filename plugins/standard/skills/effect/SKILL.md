---
name: effect
description: Effect 4 conventions for phocal-ai repositories: services and layers, tagged errors translated by tag, Effect.gen for decisions and pipe for policy, v3 to v4 spellings and the v4 traps the compiler misses. Use when writing, changing or reviewing code that imports effect or @effect/*.
---

These conventions hold in every repository on the standard's `effect` profile. A repository's own CLAUDE.md or rules add to them and win where they differ. Apply them to new and changed code, and fix a violation in existing code when you are already editing that function.

`typecheck` runs the Effect language service (`@effect/tsgo`, severities in the repository's base tsconfig), so many of these fail the build. The rest are on you and on `/standard:review`.

## Source of truth

Effect 4 differs from most examples online, which are Effect 3. Check the installed version, not memory.

The `effect` profile vendors the Effect source at `repos/effect/`: a squashed `git subtree` of `Effect-TS/effect` at the tag of the installed version (`effect@<version>`), kept in step by `/standard:apply` and checked as `source.effect` by `node .claude/standard.mjs check`. Read it in this order:

1. `repos/effect/LLMS.md`, then `repos/effect/ai-docs/src/`.
2. `repos/effect/MIGRATION.md` and `repos/effect/migration/v3-to-v4.md` for any v3 name.
3. `repos/effect/packages/*/src` for the implementation.

When the check reports `source.effect` as drift, the vendored copy is missing or at a different version from the installed one (the drift line says which): say so, and read `node_modules/effect/` (its `CHANGELOG.md` and `src/`) until `/standard:apply` brings it back. A repository that declined the subtree has an override for `source.effect`; read `node_modules/effect/` there. Whenever `repos/effect/` is absent, for any reason (a repository still on standard 1.x, for one), read `node_modules/effect/`: never answer from memory.

## Shapes

- Services: `class X extends Context.Service<X, Shape>()("@scope/pkg/X") {}`, provided with `Layer.succeed` or `Layer.effect`.
- Errors: `class E extends Schema.TaggedError<E>()("E", { ...fields }) {}`; inside a generator, fail with `return yield* new E({...})`. Expected failures are never thrown and never swallowed.
- Named, traced functions: `Effect.fn("Module.name")(function* (...) { ... })`.
- Retries are capped and jittered: `Effect.retry({ schedule: Schedule.exponential("200 millis").pipe(Schedule.jittered), times: 4 })`. Retry only transient failures, and never at two layers for the same call.
- Resources (sockets, files, handles) are acquired in a Scope (`Effect.acquireRelease`, a layer built with `Layer.effect`) and released on every exit path, interruption included.
- Tests: `@effect/vitest` with `it.effect`; control time with `TestClock`, never a real sleep. For a law over every input (a round trip, an invariant), use `it.prop` (`it.effect.prop` when the property runs an Effect) with the Schema as the input, as the typescript skill's "Property tests" section says.
- No raw Promises mixed into Effect code: wrap them once at the edge with `Effect.tryPromise`.

## Translate tagged errors by tag

When the failure channel holds tagged errors, translate with `Effect.catchTag` / `Effect.catchTags` and name every source tag:

```ts
fetchInvoice(id).pipe(
  Effect.catchTags({
    HttpNotFound: () => Effect.fail(new InvoiceMissing({ id })),
    HttpTimeout: (error) => Effect.fail(new InvoiceUnavailable({ id, after: error.after }))
  })
)
```

- Don't branch on `instanceof` or `error._tag` inside `Effect.mapError`, `Effect.catch` or `Effect.catchCause` to tell tagged failures apart.
- Don't add a catch-all that silently classifies future tags. An unhandled tag left in the channel is the point: a new failure becomes a type error until someone decides its translation.
- `Effect.mapError` is right when the whole channel has one meaning, for example wrapping one `UnknownError` from `Effect.tryPromise`.

## `Effect.gen` for decisions, `pipe` for policy

Logic goes in a generator: yielding services, dependent steps, branches, loops, early returns. Cross-cutting policy wraps it from outside: error translation, retry, timeout, spans, log annotations, `Effect.provide`.

| The code does…                                    | Use                                              |
| ------------------------------------------------- | ------------------------------------------------ |
| Yields services, runs dependent steps, branches   | `Effect.gen` or `Effect.fn("Name")(function* …)` |
| Error translation, retry, timeout, tracing        | `.pipe(...)`, or trailing `Effect.fn` arguments  |
| One pure transform of a result                    | `.pipe(Effect.map(...))`                         |
| Two or more dependent `flatMap` / `andThen` steps | Rewrite as a generator                           |

```ts
const loadInvoice = Effect.fn("Invoices.load")(
  function* (id: InvoiceId) {
    const repo = yield* InvoiceRepo
    const row = yield* repo.find(id)
    return toInvoice(row)
  },
  Effect.timeout("2 seconds"),
  Effect.retry({ schedule: Schedule.exponential("200 millis").pipe(Schedule.jittered), times: 4 })
)
```

Pass a pipeable combinator straight to `Effect.fn`; don't wrap it in `(effect) => effect.pipe(...)`.

## Effect v4 spellings

| v3                                                | v4                                                                                      |
| ------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `Context.Tag`, `Effect.Tag`, `Effect.Service`     | `class X extends Context.Service<X, Shape>()("id")`, wired with `Layer.effect`          |
| `FiberRef` with a default                         | `Context.Reference`                                                                     |
| `Effect.catchAll` / `catchAllCause` / `catchSome` | `Effect.catch` / `Effect.catchCause` / `Effect.catchFilter`                             |
| `Either`, `Effect.either`                         | `Result`, `Effect.result` (`Result.isSuccess` / `isFailure`, `.success` / `.failure`)   |
| `Effect.dieMessage(m)`                            | `Effect.die(new Error(m))`                                                              |
| `Layer.scoped`                                    | `Layer.effect` (it provides the layer `Scope`)                                          |
| `Schema.decodeUnknown`, `Schema.decode`           | `Schema.decodeUnknownEffect`, `Schema.decodeEffect`                                     |
| `Schema.optionalWith`                             | `Schema.optional` / `Schema.optionalKey`, plus `withDecodingDefaultKey` for defaults    |
| `Schema.Literal("a", "b")`, `Schema.Union(a, b)`  | `Schema.Literals(["a", "b"])`, `Schema.Union([a, b])`                                   |
| `ParseError` in the error channel                 | `SchemaError` (its issue is a `SchemaIssue`)                                            |
| `@effect/platform`, `@effect/cli`                 | `effect/socket`, `effect/FileSystem`, `effect/cli`, …; `@effect/platform-node` for Node |

## Effect v4 traps

The compiler catches none of these.

- **Empty env strings.** v4's env `ConfigProvider` drops `""`: `Config.withDefault` takes the default and `Config.option` reads `None`. An entrypoint that reads env provides `ConfigProvider.fromEnv({ preserveEmptyStrings: true })`.
- **`Queue.takeAll` waits** for at least one item on an empty queue. Never use it in a drain or shutdown path; use `Queue.clear` or a bounded poll.
- **Layers built inside a running program share its memo map.** A per-entity layer built with `Layer.build` / `buildWithScope` gets the parent's already-built services unless you wrap it in `Layer.fresh`.
- **`Effect.runFork` starts and interrupts synchronously.** Code after the call already sees the fiber's synchronous steps.
- **Tagged classes have no static `_tag`.** `MyError._tag` is `undefined`; read it from an instance or write the literal.
- **`Cause` is flat.** `exit.cause._tag === "Fail"` and `exit.cause.error` read `undefined` and make a test pass or fail for the wrong reason. Assert on `Exit` with `Effect.flip`, `Effect.exit` plus `Exit.findErrorOption`, or `Cause` helpers from `repos/effect/packages/effect/src/Cause.ts`.
- **`Effect.runPromise` rejects with the bare error**, not a `FiberFailure` wrapper.
- **`Schema.NumberFromString` coerces like `Number(s)`:** `"abc"` decodes to `NaN` and `""` to `0`. Don't use it on a wire value without a finiteness check.

---
name: typescript
description: TypeScript style for phocal-ai repositories: types as evidence, parse once at the boundary, no any, no non-null assertion, no erased casts, what the strict tsconfig flags of the standard mean for code, what to do with a flaky test, and when to write a property test. Use when writing or reviewing TypeScript in a repository on the standard.
---

The standard's tsconfig is strict: `strict`, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `verbatimModuleSyntax`, `erasableSyntaxOnly`. A repository may relax one only through an override in `.claude/standard.json`; check there before assuming a flag is on.

What the flags mean for the code you write:

- `erasableSyntaxOnly`: no `enum`, no `namespace`, no constructor parameter properties. Use `as const` objects and plain fields.
- `verbatimModuleSyntax`: type-only imports are `import type { X }` (oxlint's `consistent-type-imports` enforces it).
- `exactOptionalPropertyTypes`: an optional property is absent or its type, never `undefined` unless the type says so. Build objects by spreading only the keys you have.
- `noUncheckedIndexedAccess`: an index read may be `undefined`; branch on it, or use `Array.head` / `Option` in Effect code.
- With the `node` profile, Node runs `.ts` sources directly: relative imports carry the `.ts` extension.

## Types are evidence

A type records where a value came from and what has been checked about it. Keep the strongest type you have.

**Parse once, at the boundary.** Untrusted input is decoded from `unknown` by the adapter that owns that boundary, with `Schema.decodeUnknownEffect` (`decodeUnknownSync` / `decodeUnknownExit` outside an Effect). Typical boundaries: config files, env, HTTP and RPC payloads, message-broker payloads, database rows, bytes off the wire. Everything inward receives the parsed type and does not re-check it. A hand-written binary decoder is the one exception to "use Schema", and it still returns a typed value or a tagged error, never `unknown`.

- **Never widen a known value** to `unknown`, `object` or `Record<string, unknown>` because a broad type is easier to implement against.
- **Never erase a type and assert it back** (`x as unknown as T`, `as any as T`). An assertion parses nothing. Redesign the boundary instead: use the owning schema, a typed constructor or a brand.
- A single `as` is allowed only where TypeScript cannot express an invariant that holds at runtime. It needs a `// SAFETY:` comment saying why the invariant holds, and a `// Verified by:` line naming the test that fails if it breaks.
- No plain `any`, no non-null `!` (branch on the value, or use `Option` / `Array.head`). `pnpm lint` fails on both.

## Property tests

Write a property test when the code has a law that must hold for every input, not just the examples you thought of:

- encode then decode gives back the value (Schemas, hand-written binary decoders, serializers, URL and query builders)
- parse then print, or normalize twice, gives the same result as once
- an invariant survives any sequence of operations (a sorted set stays sorted, a balance never goes negative, a state machine never reaches a forbidden state)
- a fast path agrees with a slow, obviously correct reference

Glue code, adapters that only forward a call, and I/O don't have such a law; keep to example tests there.

With Effect, use `it.prop` (or `it.effect.prop` for an Effectful property) from `@effect/vitest`, and pass the boundary's own Schema as the input, so the generator follows the type when the type changes. No extra dependency: Effect generates and shrinks from the Schema.

```ts
import { assert, it } from "@effect/vitest"
import { Schema } from "effect"

it.prop("an order survives an encode/decode round trip", { order: Order }, ({ order }) => {
  assert.deepStrictEqual(Schema.decodeUnknownSync(Order)(Schema.encodeSync(Order)(order)), order)
})
```

For an input no Schema describes, build one with `effect/Arbitrary` (`Arbitrary.schema`, `map`, `filter`, `all`). That module is marked unstable: read it in `repos/effect` before using a combinator. Without Effect, add `fast-check` to the repository's own devDependencies.

When a property fails, the output shows the shrunk input and a replay value. Fix the code, then add the shrunk input as a plain example test beside the property, so the case stays covered whatever the generator draws next. Never lower the run count (`{ arbitrary: { runs } }`) or narrow the input to make a property pass: that hides the bug, the same way a retry hides a flaky test.

## Flaky tests

A test that fails only sometimes is a bug in the test or in the code, not noise. Find the cause and fix it. Don't make it pass with a sleep, a retry, a longer timeout or `.skip`. If you can't find the cause, delete the test, and in the commit message say why and what it was meant to cover. In Effect code, control time with `TestClock`, as the effect skill says.

---
name: typescript
description: TypeScript style for phocal-ai repositories: types as evidence, parse once at the boundary, no any, no non-null assertion, no erased casts, what the strict tsconfig flags of the standard mean for code, and what to do with a flaky test. Use when writing or reviewing TypeScript in a repository on the standard.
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

## Flaky tests

A test that fails only sometimes is a bug in the test or in the code, not noise. Find the cause and fix it. Don't make it pass with a sleep, a retry, a longer timeout or `.skip`. If you can't find the cause, delete the test, and in the commit message say why and what it was meant to cover. In Effect code, control time with `TestClock`, as the effect skill says.

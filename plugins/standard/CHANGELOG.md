# Changelog

Every change to the standard, newest first. `/standard:apply` reads the entries between a repository's applied version and the newest, and follows their migration notes. The version in `standard/standard.json` and `.claude-plugin/plugin.json` move together.

- **Major**: a requirement that existing conforming code may fail (a new strict flag, a rule at error, a formatter option).
- **Minor**: a new profile, a raised tool minimum, a new rule at warn.
- **Patch**: skills, hooks or wording only; no repository drifts.

## 1.0.0 (2026-12-13)

First version, taken from ot-gateway's configuration as of December 2026.

- Base: oxlint (type-aware, correctness and suspicious at error, perf at warn, 10 rules), oxfmt (no semicolons, double quotes, 120 columns, no trailing commas), TypeScript 7 strict with `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`, `erasableSyntaxOnly`, vitest 5, Node 24, pnpm, npm and yarn denied to Claude Code.
- Profiles: `effect` (`@effect/tsgo` ~0.76 with 18 language-service diagnostics at error), `node` (NodeNext, `.ts` imports), `react`, `next`, `tailwind`.
- Migration: none, first version.

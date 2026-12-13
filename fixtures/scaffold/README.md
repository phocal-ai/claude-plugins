# fixture-scaffold

A pnpm and Turborepo monorepo on the phocal-ai engineering standard (profiles: base, effect, node, react, next, tailwind), scaffolded by `/standard:new`.

## Layout

- `packages/core`
- `packages/ui`
- `apps/web`

## Commands

```bash
pnpm install
pnpm check      # the gate: format check, the standard's drift check, then lint, typecheck and test through turbo
pnpm format     # format everything
pnpm lint:fix   # apply oxlint's fixes
```

`.claude/standard.json` declares the standard this repository follows; `.claude/standard.mjs check` runs offline in the gate. Change it with `/standard:apply` and `/standard:override`, never by editing `.claude/standard.lock.json` or `.claude/standard.mjs` by hand.

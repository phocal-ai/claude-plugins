---
name: override
description: Record a deliberate difference from the phocal-ai engineering standard in .claude/standard.json, with its reason and an optional review date, and make the matching config change. Use for "/standard:override", "we need to keep X here", "turn off rule Y for this repo", "allow a different setting than the standard".
disable-model-invocation: true
---

A repository may differ from the standard only through an entry in `.claude/standard.json`. This skill adds one.

1. Find the path. Run `node .claude/standard.mjs check` (or the plugin's `${CLAUDE_PLUGIN_ROOT}/scripts/standard.mjs check --standard ${CLAUDE_PLUGIN_ROOT}/standard` before the first apply) and take the path from the drift line, for example `oxfmt.printWidth`, `oxlint.rules.eslint/no-console`, `tsconfig.compilerOptions.exactOptionalPropertyTypes`, `devDependencies.vitest`. A prefix covers everything under it (`oxlint.rules` would cover every rule: never use one that wide).
2. Check it is really an override:
   - **Stricter** than the standard is not an override: just change the config, and list it under `additions` if worth noting.
   - **A narrower scope** is not an override either: turning a rule off for `scripts/**` in the `overrides` block of `.oxlintrc.json` leaves the root rule as the standard says, so nothing drifts.
   - Only **loosening the repository-wide setting** needs one.
3. Ask the person for the reason unless they gave one. A reason says why this repository differs, in one sentence a reviewer can check ("CLIs print to stdout by design", "2,000 errors; turned on package by package in #123"). "Not needed" or "legacy" is not a reason.
4. Add a `review` date (`YYYY-MM-DD`) when the difference is meant to end; the drift report lists it again after that date.
5. Write the entry and the config change together:

   ```json
   {
     "path": "tsconfig.compilerOptions.exactOptionalPropertyTypes",
     "value": false,
     "reason": "…",
     "review": "2027-03-01"
   }
   ```

6. Run `node .claude/standard.mjs check`: the path now shows as `override`, and nothing as drift or invalid.

`.claude/standard.json` is owned by the maintainer (CODEOWNERS): the change goes through review like any other.

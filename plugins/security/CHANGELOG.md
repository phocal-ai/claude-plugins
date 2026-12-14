# Changelog

## 1.0.0 (2026-12-14)

First version. The `security-audit` skill from Cloudflare's [security-audit-skill](https://github.com/cloudflare/security-audit-skill) (MIT), vendored at commit `101fdc4` (see `NOTICE`). One skill, several modes, which it picks from the request:

- Guidance: a security question or a focused review, answered from the parts of the skill that fit, with no audit files.
- Diff review (`DIFF-REVIEW.md`): one read-only pass over one change, with a gate that writes a comment, SARIF and a pass or fail status. `/standard:review` runs it in observe mode (standard 2.6.0).
- Full audit (`UNIT-REVIEW.md`): one reviewer per unit of about 12 files, a second check, cross-unit and dependency passes; writes `FINAL-REPORT.md`, SARIF and the `baseline.json` that later diff reviews read. `advise.cjs` prints the plan and its cost first.
- Threat model (`THREAT-MODEL.md`): a draft of the repository's threat model for its owners to correct.
- Dependency check (`deps/scan-deps.cjs`): locked versions against OSV advisories, then a reachability decision. It asks before it sends package names out.

Changes from upstream:

- `security-audit`: a note under the title says `$SKILL_DIR` is `${CLAUDE_PLUGIN_ROOT}/skills/security-audit`, since the skill's scripts run from the audited repository, not from the skill's directory. The `SKILL.md` carries a comment below its frontmatter saying it was modified.

The vendored skill is excluded from oxfmt and oxlint so it stays diffable against upstream. Its own tests (`*.test.cjs`, `*.test.py`) are vendored but not run here; upstream's CI runs them.

To update from upstream: copy `skills/security-audit` over the vendored one, reapply the change above, record the new commit in `NOTICE`, and add an entry here.

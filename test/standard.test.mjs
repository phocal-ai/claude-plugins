// Tests for plugins/standard/scripts/standard.mjs: the drift check is the only thing between a repository and
// the standard, so each test plants one kind of difference and asserts the check reports it, and nothing else.
import assert from "node:assert/strict"
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { describe, it } from "node:test"
import { fileURLToPath } from "node:url"

import {
  compare,
  compareVersions,
  merge,
  parseJsonc,
  recommendedFor,
  render,
  resolveStandard
} from "../plugins/standard/scripts/standard.mjs"

const STANDARD = join(dirname(fileURLToPath(import.meta.url)), "../plugins/standard/standard")

/** A repository that renders the resolved standard exactly: the check must find nothing in it. */
const conformingRepo = (profiles, edit = (files) => files) => {
  const repo = mkdtempSync(join(tmpdir(), "standard-"))
  const standard = resolveStandard(STANDARD, profiles)
  const rendered = render(standard, recommendedFor(repo, standard, {}))
  const pkg = {
    name: "fixture",
    packageManager: "pnpm@10.28.0",
    scripts: { ...rendered["package.json"].scripts, typecheck: "tsc -p tsconfig.json", test: "vitest run" },
    devDependencies: rendered["package.json"].devDependencies
  }
  const files = edit({
    "package.json": pkg,
    ".oxlintrc.json": rendered[".oxlintrc.json"],
    ".oxfmtrc.json": rendered[".oxfmtrc.json"],
    "tsconfig.base.json": rendered["tsconfig.base.json"],
    ".claude/settings.json": rendered[".claude/settings.json"],
    ".editorconfig": rendered[".editorconfig"],
    ".nvmrc": rendered[".nvmrc"]
  })
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(dirname(join(repo, name)), { recursive: true })
    writeFileSync(join(repo, name), typeof content === "string" ? content : JSON.stringify(content, null, 2))
  }
  return { repo, standard }
}

/** The source.effect drift findings, as [expected, found]. */
const sourceDrift = ({ repo, standard }) =>
  compare(repo, standard, {})
    .drift.filter((f) => f.path === "source.effect")
    .map((f) => [f.expected, f.actual])

describe("compare", () => {
  it("finds no drift in a repository rendered from the standard, for every profile", () => {
    const { repo, standard } = conformingRepo(["base", "effect", "node", "react", "next", "tailwind"])
    const result = compare(repo, standard, {})
    assert.deepEqual(result.drift, [])
  })

  it("reports the marketplace under a retired name, and the plugins still enabled from it", () => {
    const { repo, standard } = conformingRepo(["base"], (files) => {
      const source = { source: "github", repo: "phocal-ai/claude-plugins" }
      files[".claude/settings.json"] = {
        ...files[".claude/settings.json"],
        extraKnownMarketplaces: { phocal: { source }, renamed: { source }, other: { source: { repo: "acme/x" } } },
        enabledPlugins: { "standard@phocal": true, "verify@phocal": true, "verify@renamed": true, "x@other": true }
      }
      return files
    })
    const drift = compare(repo, standard, {})
      .drift.filter((f) => !f.path.startsWith("recommended."))
      .map((f) => [f.path, f.actual])
    assert.deepEqual(drift.toSorted(), [
      ["claude.enabledPlugins.standard@phocal", "present"],
      ["claude.enabledPlugins.standard@phocal-engineering", "unset"],
      ["claude.enabledPlugins.verify@phocal", "present"],
      ["claude.enabledPlugins.verify@renamed", "present"],
      ["claude.marketplace.phocal", "present"],
      ["claude.marketplace.phocal-engineering", "missing"],
      ["claude.marketplace.renamed", "present"]
    ])
  })

  it("reports plugins enabled from a retired name even when the settings never add that marketplace", () => {
    const { repo, standard } = conformingRepo(["base"], (files) => {
      files[".claude/settings.json"].enabledPlugins["standard@phocal"] = true
      return files
    })
    const paths = compare(repo, standard, {}).drift.map((f) => f.path)
    assert.deepEqual(paths, ["claude.enabledPlugins.standard@phocal"])
  })

  it("reports a weaker tsconfig flag, an older tool and a missing lint rule, each by path", () => {
    const { repo, standard } = conformingRepo(["base", "effect"], (files) => {
      files["tsconfig.base.json"].compilerOptions.exactOptionalPropertyTypes = false
      files["package.json"].devDependencies["@effect/tsgo"] = "~0.63.0"
      delete files[".oxlintrc.json"].rules["typescript/no-explicit-any"]
      return files
    })
    const paths = compare(repo, standard, {}).drift.map((f) => f.path)
    assert.deepEqual(paths.toSorted(), [
      "devDependencies.@effect/tsgo",
      "oxlint.rules.typescript/no-explicit-any",
      "tsconfig.compilerOptions.exactOptionalPropertyTypes"
    ])
  })

  it("accepts a stricter repository: newer tools, a warn rule raised to error", () => {
    const { repo, standard } = conformingRepo(["base"], (files) => {
      files["package.json"].devDependencies.oxlint = "^2.0.0"
      files[".oxlintrc.json"].categories.perf = "error"
      return files
    })
    assert.deepEqual(compare(repo, standard, {}).drift, [])
  })

  it("moves a difference with an override to overridden, and flags overrides without a reason or a difference", () => {
    const { repo, standard } = conformingRepo(["base"], (files) => {
      files[".oxfmtrc.json"].printWidth = 80
      return files
    })
    const result = compare(repo, standard, {
      overrides: [
        { path: "oxfmt.printWidth", value: 80, reason: "Wide tables in docs" },
        { path: "oxfmt.semi", value: true },
        { path: "tsconfig.compilerOptions.strict", value: false, reason: "Nothing differs here", review: "2000-01-01" }
      ]
    })
    assert.deepEqual(result.drift, [])
    assert.deepEqual(
      result.overridden.map((f) => f.path),
      ["oxfmt.printWidth"]
    )
    assert.deepEqual(
      result.invalid.map((o) => o.path),
      ["oxfmt.semi"]
    )
    assert.deepEqual(
      result.unused.map((o) => o.path),
      ["oxfmt.semi", "tsconfig.compilerOptions.strict"]
    )
    assert.deepEqual(
      result.due.map((o) => o.path),
      ["tsconfig.compilerOptions.strict"]
    )
  })

  it("reads a tsconfig through a relative extends, and Effect diagnostics from its plugin entry", () => {
    const { repo, standard } = conformingRepo(["base", "effect"], (files) => {
      files["config/base.json"] = files["tsconfig.base.json"]
      files["config/base.json"].compilerOptions.plugins[0].diagnosticSeverity.effectInFailure = "warning"
      files["tsconfig.base.json"] = '{ "extends": "./config/base.json", // comment\n "compilerOptions": {}, }'
      return files
    })
    const paths = compare(repo, standard, {}).drift.map((f) => f.path)
    assert.deepEqual(paths, ["effectDiagnostics.effectInFailure"])
  })

  it("resolves a catalog: version from pnpm-workspace.yaml and finds a tool only a workspace package declares", () => {
    const { repo, standard } = conformingRepo(["base"], (files) => {
      files["package.json"].devDependencies.typescript = "catalog:"
      delete files["package.json"].devDependencies.vitest
      files["pnpm-workspace.yaml"] = "packages:\n  - packages/*\n\ncatalog:\n  'typescript': ^6.0.3\n"
      files["packages/a/package.json"] = { name: "a", devDependencies: { vitest: "^4.1.0" } }
      return files
    })
    const drift = compare(repo, standard, {}).drift.map((f) => [f.path, f.actual])
    assert.deepEqual(drift, [
      ["devDependencies.typescript", "^6.0.3"],
      ["devDependencies.vitest", "^4.1.0"]
    ])
  })

  it("requires the Effect source at repos/effect at the version the repository installs", () => {
    const withEffect = (edit) =>
      conformingRepo(["base", "effect"], (files) => {
        files["package.json"].dependencies = { effect: "^4.1.0" }
        return edit(files)
      })

    // Not vendored, and only a range says which version: missing, at the version the install will resolve.
    const unresolved = "effect@<the version pnpm install resolves> at repos/effect"
    assert.deepEqual(sourceDrift(withEffect((files) => files)), [[unresolved, "missing"]])

    // Not vendored, pinned exactly (also under optionalDependencies): the pin is the expected version.
    const pinned = conformingRepo(["base", "effect"], (files) => {
      files["package.json"].optionalDependencies = { effect: "4.1.7" }
      return files
    })
    assert.deepEqual(sourceDrift(pinned), [["effect@4.1.7 at repos/effect", "missing"]])

    // A range never names the version: vendored at what a later install resolves is not drift on a fresh clone.
    const ranged = withEffect((files) => {
      files["repos/effect/packages/effect/package.json"] = { name: "effect", version: "4.2.1" }
      return files
    })
    assert.deepEqual(sourceDrift(ranged), [])

    // Declared only where the checker does not look (a nested workspace glob): the lockfile still names it.
    const nested = conformingRepo(["base", "effect"], (files) => {
      files["pnpm-workspace.yaml"] = "packages:\n  - apps/*/services/*\n"
      files["apps/a/services/b/package.json"] = { name: "b", dependencies: { effect: "^4.1.0" } }
      files["pnpm-lock.yaml"] =
        "lockfileVersion: '9.0'\n\nimporters:\n\n  .: {}\n\n  apps/a/services/b:\n    dependencies:\n      effect:\n        specifier: ^4.1.0\n        version: 4.2.1\n"
      return files
    })
    assert.deepEqual(sourceDrift(nested), [["effect@4.2.1 at repos/effect", "missing"]])

    // Vendored at an older version than the one installed: the installed copy wins over the declared range.
    const stale = withEffect((files) => {
      files["node_modules/effect/package.json"] = { name: "effect", version: "4.2.1" }
      files["repos/effect/packages/effect/package.json"] = { name: "effect", version: "4.1.7" }
      return files
    })
    assert.deepEqual(sourceDrift(stale), [["effect@4.2.1 at repos/effect", "effect@4.1.7"]])

    // Vendored at the installed version, and a workspace package is where Effect is declared.
    const current = conformingRepo(["base", "effect"], (files) => {
      files["pnpm-workspace.yaml"] = "packages:\n  - packages/*\n"
      files["packages/a/package.json"] = { name: "a", dependencies: { effect: "4.2.1" } }
      files["repos/effect/packages/effect/package.json"] = { name: "effect", version: "4.2.1" }
      return files
    })
    assert.deepEqual(sourceDrift(current), [])

    // The lockfile decides before the install does, so a fresh clone and an installed one agree.
    const lock = `lockfileVersion: '9.0'\n\nimporters:\n\n  .:\n    dependencies:\n      effect:\n        specifier: ^4.1.0\n        version: 4.2.1(typescript@7.0.2)\n      effect-extra:\n        specifier: ^9.0.0\n        version: 9.9.9\n\npackages:\n\n  effect@4.9.9:\n    resolution: {integrity: x}\n`
    const locked = (vendored, extra = {}) =>
      withEffect((files) => {
        files["pnpm-lock.yaml"] = lock
        files["repos/effect/packages/effect/package.json"] = { name: "effect", version: vendored }
        return { ...files, ...extra }
      })
    assert.deepEqual(sourceDrift(locked("4.2.1")), [])
    assert.deepEqual(sourceDrift(locked("4.1.0")), [["effect@4.2.1 at repos/effect", "effect@4.1.0"]])
    const staleInstall = { "node_modules/effect/package.json": { name: "effect", version: "4.1.9" } }
    assert.deepEqual(sourceDrift(locked("4.2.1", staleInstall)), [])

    // A range that names no version, with no lockfile and no install: a missing source is still drift.
    const loose = (vendored) =>
      conformingRepo(["base", "effect"], (files) => {
        files["package.json"].dependencies = { effect: "^4" }
        if (vendored) files["repos/effect/packages/effect/package.json"] = { name: "effect", version: vendored }
        return files
      })
    assert.deepEqual(sourceDrift(loose()), [[unresolved, "missing"]])
    assert.deepEqual(sourceDrift(loose("4.2.1")), [])

    // Pre-releases order by their identifiers: beta.12 is newer than beta.5, and the release newer than both.
    const prerelease = (a, b, vendored) =>
      conformingRepo(["base", "effect"], (files) => {
        files["package.json"].dependencies = { effect: a }
        files["pnpm-workspace.yaml"] = "packages:\n  - packages/*\n"
        files["packages/a/package.json"] = { name: "a", dependencies: { effect: b } }
        files["repos/effect/packages/effect/package.json"] = { name: "effect", version: vendored }
        return files
      })
    assert.deepEqual(sourceDrift(prerelease("4.0.0-beta.5", "4.0.0-beta.12", "4.0.0-beta.12")), [])
    assert.deepEqual(sourceDrift(prerelease("4.0.0", "4.0.0-beta.12", "4.0.0")), [])
    assert.deepEqual(sourceDrift(prerelease("4.0.0-beta.12", "4.0.0", "4.0.0")), [])

    // No Effect dependency: nothing to vendor.
    assert.deepEqual(sourceDrift(conformingRepo(["base", "effect"])), [])

    // Declined with a reason: overridden, not drift.
    const { repo, standard } = withEffect((files) => files)
    const result = compare(repo, standard, { overrides: [{ path: "source.effect", reason: "A test fixture" }] })
    assert.deepEqual(result.drift, [])
    assert.deepEqual(
      result.overridden.map((f) => f.path),
      ["source.effect"]
    )
  })

  it("keeps repos/ out of lint and format with the effect profile", () => {
    const rendered = render(resolveStandard(STANDARD, ["base", "effect", "next"]))
    assert.ok(rendered[".oxlintrc.json"].ignorePatterns.includes("repos/**"))
    assert.ok(rendered[".oxlintrc.json"].ignorePatterns.includes("**/.next/**"))
    assert.deepEqual(rendered[".oxfmtrc.json"].ignorePatterns, ["repos/**"])
  })

  it("reports scripts that lack a token the standard names", () => {
    const { repo, standard } = conformingRepo(["base"], (files) => {
      files["package.json"].scripts.lint = "oxlint --type-aware"
      delete files["package.json"].scripts.check
      return files
    })
    const paths = compare(repo, standard, {}).drift.map((f) => f.path)
    assert.deepEqual(paths, ["scripts.lint", "scripts.check"])
  })
})

/** The recommended-setup drift paths in a repository. */
const recommendedDrift = (repo, standard, declaration = {}) =>
  compare(repo, standard, declaration)
    .drift.map((f) => f.path)
    .filter((path) => path.startsWith("recommended."))

describe("recommended setup", () => {
  it("expects only the security setup of a repository with no other signal", () => {
    const { repo, standard } = conformingRepo(["base", "effect", "node"])
    assert.deepEqual(
      recommendedFor(repo, standard, {}).map(({ name, signals }) => [name, signals]),
      [["security", ["every repository"]]]
    )
    const settings = render(standard, recommendedFor(repo, standard, {}))[".claude/settings.json"]
    assert.deepEqual(Object.keys(settings.enabledPlugins), [
      "standard@phocal-engineering",
      "security-guidance@claude-plugins-official",
      "security@phocal-engineering"
    ])
    assert.equal(
      settings.extraKnownMarketplaces["claude-plugins-official"].source.repo,
      "anthropics/claude-plugins-official"
    )
    assert.equal(settings.env, undefined)
    assert.deepEqual(render(standard, [])[".claude/settings.json"].enabledPlugins, {
      "standard@phocal-engineering": true
    })
  })

  it("reports the security plugins a repository lacks, and lets an override opt it out", () => {
    const { repo, standard } = conformingRepo(["base", "node"], (files) => {
      files[".claude/settings.json"] = {
        ...files[".claude/settings.json"],
        enabledPlugins: { "standard@phocal-engineering": true }
      }
      return files
    })
    assert.deepEqual(recommendedDrift(repo, standard), [
      "recommended.security.enabledPlugins.security-guidance@claude-plugins-official",
      "recommended.security.enabledPlugins.security@phocal-engineering"
    ])
    const declaration = { overrides: [{ path: "recommended.security", reason: "No Python on the dev machines" }] }
    assert.deepEqual(recommendedDrift(repo, standard, declaration), [])
    assert.deepEqual(
      render(standard, recommendedFor(repo, standard, declaration))[".claude/settings.json"].enabledPlugins,
      {
        "standard@phocal-engineering": true
      }
    )
  })

  it("turns on claude-security for a repository with a SARIF scanner, or listed by name", () => {
    const { repo, standard } = conformingRepo(["base", "node"])
    assert.deepEqual(recommendedDrift(repo, standard, { recommended: ["security-triage"] }), [
      "recommended.security-triage.enabledPlugins.claude-security@claude-plugins-official"
    ])
    mkdirSync(join(repo, ".github/workflows"), { recursive: true })
    writeFileSync(join(repo, ".github/workflows/codeql.yml"), "name: CodeQL\n")
    assert.deepEqual(
      recommendedFor(repo, standard, {}).map(({ name, signals }) => [name, signals]),
      [
        ["security", ["every repository"]],
        ["security-triage", ["file .github/workflows/codeql.yml"]]
      ]
    )
    const settings = render(standard, recommendedFor(repo, standard, {}))[".claude/settings.json"]
    assert.equal(settings.enabledPlugins["claude-security@claude-plugins-official"], true)
  })

  it("turns on both Vercel plugins with telemetry off, and design, for the next profile", () => {
    const { repo, standard } = conformingRepo(["base", "react", "next"])
    assert.deepEqual(
      recommendedFor(repo, standard, {}).map(({ name, signals }) => [name, signals]),
      [
        ["vercel", ["profile next"]],
        ["ui", ["profile react", "profile next"]],
        ["security", ["every repository"]]
      ]
    )
    const settings = render(standard, recommendedFor(repo, standard, {}))[".claude/settings.json"]
    assert.deepEqual(settings.enabledPlugins, {
      "standard@phocal-engineering": true,
      "vercel@claude-plugins-official": true,
      "vercel@phocal-engineering": true,
      "design@phocal-engineering": true,
      "security-guidance@claude-plugins-official": true,
      "security@phocal-engineering": true
    })
    assert.equal(
      settings.extraKnownMarketplaces["claude-plugins-official"].source.repo,
      "anthropics/claude-plugins-official"
    )
    assert.deepEqual(settings.env, { VERCEL_PLUGIN_TELEMETRY: "off" })
    assert.deepEqual(recommendedDrift(repo, standard), [])
  })

  it("finds a vercel.json at the root or in a workspace package, and reports what the settings lack", () => {
    const { repo, standard } = conformingRepo(["base", "node"])
    writeFileSync(join(repo, "pnpm-workspace.yaml"), "packages:\n  - apps/*\n")
    mkdirSync(join(repo, "apps/web"), { recursive: true })
    writeFileSync(join(repo, "apps/web/package.json"), "{}")
    writeFileSync(join(repo, "apps/web/vercel.json"), "{}")
    assert.deepEqual(
      recommendedFor(repo, standard, {}).map(({ signals }) => signals),
      [["file apps/web/vercel.json"], ["every repository"]]
    )
    // The official marketplace is already added for the security setup every repository gets.
    assert.deepEqual(recommendedDrift(repo, standard), [
      "recommended.vercel.enabledPlugins.vercel@claude-plugins-official",
      "recommended.vercel.enabledPlugins.vercel@phocal-engineering",
      "recommended.vercel.env.VERCEL_PLUGIN_TELEMETRY"
    ])
  })

  it("applies a setup listed by name, and lets an override opt a repository out", () => {
    const { repo, standard } = conformingRepo(["base", "node"])
    assert.equal(recommendedDrift(repo, standard, { recommended: ["vercel"] }).length, 3)
    const declaration = {
      profiles: ["base", "react", "next"],
      overrides: [{ path: "recommended.vercel", reason: "Deploys to Fly" }]
    }
    const result = compare(repo, standard, declaration)
    assert.deepEqual(
      result.drift.map((f) => f.path).filter((p) => p.startsWith("recommended.")),
      ["recommended.ui.enabledPlugins.design@phocal-engineering"]
    )
    assert.equal(result.overridden.filter((f) => f.path.startsWith("recommended.vercel.")).length, 3)
    assert.deepEqual(result.unused, [])
    // render leaves an opted-out setup out
    const settings = render(standard, recommendedFor(repo, standard, declaration))[".claude/settings.json"]
    assert.equal(settings.enabledPlugins["vercel@phocal-engineering"], undefined)
    assert.equal(settings.enabledPlugins["design@phocal-engineering"], true)
  })

  it("finds workspace files whatever form the repository path takes, and ignores a malformed opt-in", () => {
    const { repo, standard } = conformingRepo(["base", "node"])
    writeFileSync(join(repo, "pnpm-workspace.yaml"), "packages:\n  - apps/*\n")
    mkdirSync(join(repo, "apps/web"), { recursive: true })
    writeFileSync(join(repo, "apps/web/package.json"), "{}")
    writeFileSync(join(repo, "apps/web/vercel.json"), "{}")
    assert.deepEqual(
      recommendedFor(`${repo}/`, standard, {}).map(({ name }) => name),
      ["vercel", "security"]
    )
    assert.deepEqual(
      recommendedFor(join(repo, "apps"), standard, { recommended: "vercel-x" }).map(({ name }) => name),
      ["security"]
    )
  })

  it("matches a dependency signal and expects its MCP servers in .mcp.json", () => {
    const { repo, standard } = conformingRepo(["base", "node"], (files) => ({
      ...files,
      "package.json": { ...files["package.json"], dependencies: { "some-db": "^1.0.0" } }
    }))
    const withDb = {
      ...standard,
      recommended: {
        marketplaces: {},
        setups: { db: { when: { dependencies: ["some-db"] }, mcpServers: { db: { command: "db-mcp" } } } }
      }
    }
    const applies = recommendedFor(repo, withDb, {})
    assert.deepEqual(
      applies.map(({ signals }) => signals),
      [["dependency some-db"]]
    )
    assert.deepEqual(render(withDb, applies)[".mcp.json"], { mcpServers: { db: { command: "db-mcp" } } })
    assert.deepEqual(recommendedDrift(repo, withDb), ["recommended.db.mcp.db"])
    writeFileSync(join(repo, ".mcp.json"), JSON.stringify({ mcpServers: { db: { command: "own" } } }))
    assert.deepEqual(recommendedDrift(repo, withDb), [])
  })

  it("turns on design and the shadcn MCP server for a components.json in a workspace package", () => {
    const { repo, standard } = conformingRepo(["base", "node"])
    writeFileSync(join(repo, "pnpm-workspace.yaml"), "packages:\n  - packages/*\n")
    mkdirSync(join(repo, "packages/ui"), { recursive: true })
    writeFileSync(join(repo, "packages/ui/package.json"), "{}")
    writeFileSync(join(repo, "packages/ui/components.json"), "{}")
    const applies = recommendedFor(repo, standard, {})
    assert.deepEqual(
      applies.map(({ name, signals }) => [name, signals]),
      [
        ["shadcn", ["file packages/ui/components.json"]],
        ["security", ["every repository"]]
      ]
    )
    assert.deepEqual(render(standard, applies)[".mcp.json"], {
      mcpServers: { shadcn: { command: "npx", args: ["shadcn@latest", "mcp"] } }
    })
    assert.deepEqual(recommendedDrift(repo, standard), [
      "recommended.shadcn.enabledPlugins.design@phocal-engineering",
      "recommended.shadcn.mcp.shadcn"
    ])
  })

  it("turns on design for a dependency on any @ui-sdk/ package, matched by prefix", () => {
    const { repo, standard } = conformingRepo(["base", "node"])
    writeFileSync(join(repo, "pnpm-workspace.yaml"), "packages:\n  - packages/*\n")
    mkdirSync(join(repo, "packages/ui"), { recursive: true })
    writeFileSync(
      join(repo, "packages/ui/package.json"),
      JSON.stringify({ dependencies: { "@ui-sdk/core": "0.1.0-beta.25", "@ui-sdk/react": "0.1.0-beta.25" } })
    )
    const applies = recommendedFor(repo, standard, {})
    assert.deepEqual(
      applies.map(({ name, signals }) => [name, signals]),
      [
        ["ui-sdk", ["dependency @ui-sdk/core", "dependency @ui-sdk/react"]],
        ["security", ["every repository"]]
      ]
    )
    assert.deepEqual(recommendedDrift(repo, standard), ["recommended.ui-sdk.enabledPlugins.design@phocal-engineering"])
  })

  it("lists Radix as information, never as drift, and an override silences it", () => {
    const { repo, standard } = conformingRepo(["base", "node"], (files) => ({
      ...files,
      "package.json": { ...files["package.json"], dependencies: { "@radix-ui/react-dialog": "^1.1.0" } }
    }))
    const result = compare(repo, standard, {})
    assert.deepEqual(result.drift, [])
    assert.deepEqual(
      result.info.map((f) => [f.path, f.actual]),
      [["advisory.radix", "dependency @radix-ui/react-dialog"]]
    )
    assert.match(result.info[0].expected, /Base UI/)
    const overrides = [{ path: "advisory.radix", reason: "Moving after the launch" }]
    const silenced = compare(repo, standard, { overrides })
    assert.deepEqual(silenced.info, [])
    assert.deepEqual(
      silenced.overridden.map((f) => f.path),
      ["advisory.radix"]
    )
    assert.deepEqual(silenced.unused, [])
  })

  it("is part of the resolved standard, so the lock carries it", () => {
    assert.ok(resolveStandard(STANDARD, ["base"]).recommended.setups.vercel)
  })
})

describe("helpers", () => {
  it("compares the lowest version a range allows", () => {
    assert.ok(compareVersions("~0.63.0", "~0.76.0") < 0)
    assert.ok(compareVersions("^1.97.0", "^1.96.0") > 0)
    assert.equal(compareVersions("24", "24.0.0"), 0)
    assert.ok(Number.isNaN(compareVersions("workspace:*", "^1.0.0")))
  })

  it("parses comments and trailing commas but leaves // inside strings alone", () => {
    assert.deepEqual(parseJsonc('{ "a": "http://x", /* b */ "c": [1,], }'), { a: "http://x", c: [1] })
  })

  it("merges string arrays as a union and lets later scalars win", () => {
    assert.deepEqual(merge({ a: ["x"], b: 1, c: { d: 1 } }, { a: ["y", "x"], b: 2, c: { e: 2 } }), {
      a: ["x", "y"],
      b: 2,
      c: { d: 1, e: 2 }
    })
  })

  it("refuses an unknown profile", () => {
    assert.throws(() => resolveStandard(STANDARD, ["base", "angular"]), /Unknown profile "angular"/)
  })
})

// Tests for plugins/standard/scripts/new.mjs: a scaffold must conform to the standard it was rendered from,
// whatever profiles it is asked for. That a scaffold also passes its own gate on real tools is proven by
// fixtures/scaffold in CI.
import assert from "node:assert/strict"
import { existsSync, mkdtempSync, readFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { describe, it } from "node:test"
import { fileURLToPath } from "node:url"

import { scaffold, scaffoldProfiles } from "../plugins/standard/scripts/new.mjs"
import { compare } from "../plugins/standard/scripts/standard.mjs"

const STANDARD = join(dirname(fileURLToPath(import.meta.url)), "../plugins/standard/standard")
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"))

const scaffolded = (profiles, overrides = []) => {
  const dir = join(mkdtempSync(join(tmpdir(), "scaffold-")), "acme")
  const result = scaffold({ dir, name: "acme", profiles, standardDir: STANDARD, overrides })
  return { dir, ...result }
}

describe("scaffoldProfiles", () => {
  it("adds react for next, and node for a core package", () => {
    assert.deepEqual(scaffoldProfiles([]), ["base", "node"])
    assert.deepEqual(scaffoldProfiles(["base", "effect"]), ["base", "effect", "node"])
    assert.deepEqual(scaffoldProfiles(["next"]), ["base", "react", "next"])
    assert.deepEqual(scaffoldProfiles(["tailwind", "react"]), ["base", "react", "tailwind"])
    assert.deepEqual(scaffoldProfiles(["next", "effect", "tailwind"]), [
      "base",
      "effect",
      "node",
      "react",
      "next",
      "tailwind"
    ])
  })
})

describe("scaffold", () => {
  for (const profiles of [[], ["effect"], ["react"], ["node", "react"], ["next", "tailwind"]]) {
    it(`writes a repository with no drift for ${profiles.join(", ") || "base"}`, () => {
      const { dir, profiles: used } = scaffolded(profiles)
      const lock = readJson(join(dir, ".claude/standard.lock.json"))
      assert.deepEqual(lock.profiles, used)
      const result = compare(dir, lock, readJson(join(dir, ".claude/standard.json")))
      // The Effect source is vendored after the install (/standard:new); the next test covers it.
      assert.deepEqual(
        result.drift.filter((f) => f.path !== "source.effect"),
        []
      )
      assert.ok(existsSync(join(dir, ".claude/standard.mjs")))
      assert.match(readFileSync(join(dir, "REVIEW.md"), "utf8"), /^# Review instructions/)
      assert.match(readFileSync(join(dir, ".claude/skills/steward/SKILL.md"), "utf8"), /^name: steward$/m)
      // A repository with a UI also gets the design rules, and the line that points agents at them.
      assert.equal(existsSync(join(dir, "DESIGN.md")), used.includes("react"))
      assert.equal(
        existsSync(join(dir, "CLAUDE.md")) && readFileSync(join(dir, "CLAUDE.md"), "utf8").includes("read DESIGN.md"),
        used.includes("react")
      )
    })
  }

  it("reports only the missing Effect source with the effect profile, until it is vendored", () => {
    const { dir } = scaffolded(["effect"])
    const pkg = readJson(join(dir, "packages/core/package.json"))
    // No lockfile and no install yet: an exact pin names the version the subtree must be at.
    assert.match(pkg.dependencies.effect, /^\d+\.\d+\.\d+/)
    const lock = readJson(join(dir, ".claude/standard.lock.json"))
    const drift = compare(dir, lock, readJson(join(dir, ".claude/standard.json"))).drift
    assert.deepEqual(
      drift.map((f) => [f.path, f.expected]),
      [["source.effect", `effect@${pkg.dependencies.effect} at repos/effect`]]
    )
    assert.equal(readFileSync(join(dir, ".gitattributes"), "utf8").includes("repos/** linguist-generated"), true)
    assert.ok(readJson(join(dir, ".oxlintrc.json")).ignorePatterns.includes("repos/**"))
    assert.ok(readJson(join(dir, ".oxfmtrc.json")).ignorePatterns.includes("repos/**"))
  })

  it("lays out a pnpm and Turborepo monorepo with turbo installed and the packages named for the repository", () => {
    const { dir, packages } = scaffolded(["effect", "next", "tailwind"])
    assert.deepEqual(packages, ["packages/core", "packages/ui", "apps/web"])
    const pkg = readJson(join(dir, "package.json"))
    assert.match(pkg.scripts.check, /turbo run/)
    assert.ok(pkg.devDependencies.turbo)
    assert.match(pkg.packageManager, /^pnpm@/)
    assert.ok(readJson(join(dir, "turbo.json")).tasks["//#lint"])
    assert.equal(readJson(join(dir, "packages/ui/package.json")).name, "@acme/ui")
    const web = readJson(join(dir, "apps/web/package.json"))
    assert.equal(web.dependencies["@acme/ui"], "workspace:*")
    assert.ok(web.devDependencies.tailwindcss)
    assert.match(readFileSync(join(dir, "apps/web/app/page.tsx"), "utf8"), /from "@acme\/ui\/Badge"/)
    const settings = readJson(join(dir, ".claude/settings.json"))
    assert.equal(settings.enabledPlugins["standard@phocal-engineering"], true)
    assert.ok(settings.permissions.deny.length > 0)
    // A Next.js app gets the recommended Vercel and UI setup, and the check agrees with what was written.
    assert.equal(settings.enabledPlugins["vercel@claude-plugins-official"], true)
    assert.equal(settings.enabledPlugins["vercel@phocal-engineering"], true)
    assert.equal(settings.enabledPlugins["design@phocal-engineering"], true)
    assert.equal(settings.env.VERCEL_PLUGIN_TELEMETRY, "off")
  })

  it("writes only the security setup for a library with no other signal", () => {
    const { dir } = scaffolded(["effect"])
    const settings = readJson(join(dir, ".claude/settings.json"))
    assert.deepEqual(Object.keys(settings.enabledPlugins), [
      "standard@phocal-engineering",
      "security-guidance@claude-plugins-official",
      "security@phocal-engineering"
    ])
    assert.equal(settings.env, undefined)
  })

  it("keeps the overrides it is given", () => {
    const overrides = [{ path: "source.effect", reason: "test" }]
    const { dir } = scaffolded(["effect"], overrides)
    assert.deepEqual(readJson(join(dir, ".claude/standard.json")).overrides, overrides)
  })

  it("refuses a name that is not a package name", () => {
    const dir = join(mkdtempSync(join(tmpdir(), "scaffold-")), "x")
    assert.throws(() => scaffold({ dir, name: "Not Valid", profiles: [], standardDir: STANDARD }), /not a valid/)
  })
})

// Writes the standard into every fixture under fixtures/: the rendered config files, the standard's scripts and
// devDependencies in package.json, and the lock with its checker copy. CI runs it and fails when the result
// differs from what is committed, then installs each fixture and runs its gate, so a change to the standard is
// proven on real tools before any repository receives it.
//
// fixtures/scaffold is what /standard:new writes, regenerated whole from its declared profiles and overrides.
// The single-package fixtures take their sources and dependencies from the same starters (plugins/standard/
// scaffold), so a scaffolded repository runs code these fixtures prove.
//
//   node scripts/sync-fixtures.mjs

import { execFileSync } from "node:child_process"
import { readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

import { PNPM, copyStarterSources, scaffold, starterManifest } from "../plugins/standard/scripts/new.mjs"
import { parseJsonc, recommendedFor, render, resolveStandard } from "../plugins/standard/scripts/standard.mjs"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const plugin = join(root, "plugins/standard")
const json = (value) => `${JSON.stringify(value, null, 2)}\n`
const read = (path) => parseJsonc(readFileSync(path, "utf8"))
const sorted = (object) => Object.fromEntries(Object.entries(object).toSorted(([a], [b]) => a.localeCompare(b)))

/** The starter whose sources each single-package fixture runs. */
const STARTERS = { "node-effect": "core-effect", react: "ui" }
/** What an install or a build leaves in a fixture; everything else in fixtures/scaffold is regenerated. */
const KEEP = new Set(["node_modules", "pnpm-lock.yaml", ".turbo", ".next", "next-env.d.ts"])

/** Formats the fixture with its own oxfmt once it is installed (CI installs before it syncs). */
const format = (name, dir) => {
  try {
    execFileSync(join(dir, "node_modules/.bin/oxfmt"), ["--write", "."], { cwd: dir, stdio: "ignore" })
  } catch {
    process.stdout.write(`${name}: not installed, so not formatted; run pnpm install there first\n`)
  }
}

const clear = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (KEEP.has(entry.name)) continue
    const path = join(dir, entry.name)
    if (entry.isDirectory()) clear(path)
    else rmSync(path)
  }
}

const syncScaffold = (name, dir) => {
  const declaration = read(join(dir, ".claude/standard.json"))
  clear(dir)
  scaffold({
    dir,
    name: `fixture-${name}`,
    profiles: declaration.profiles,
    standardDir: join(plugin, "standard"),
    overrides: declaration.overrides ?? []
  })
  format(name, dir)
}

const syncPackage = (name, dir) => {
  const declaration = read(join(dir, ".claude/standard.json"))
  const standard = resolveStandard(join(plugin, "standard"), declaration.profiles)
  const files = render(standard, recommendedFor(dir, standard, declaration))
  const starter = STARTERS[name]

  const pkg = read(join(dir, "package.json"))
  const wanted = files["package.json"]
  const own = starter === undefined ? {} : starterManifest(starter)
  pkg.packageManager = `${wanted.packageManager}@${PNPM}`
  pkg.scripts = { ...pkg.scripts, ...wanted.scripts, check: pkg.scripts.check }
  pkg.dependencies = sorted({ ...pkg.dependencies, ...own.dependencies })
  pkg.devDependencies = sorted({ ...pkg.devDependencies, ...wanted.devDependencies, ...own.devDependencies })
  writeFileSync(join(dir, "package.json"), json(pkg))

  if (starter !== undefined) {
    rmSync(join(dir, "src"), { recursive: true, force: true })
    rmSync(join(dir, "test"), { recursive: true, force: true })
    copyStarterSources(starter, dir, "@fixture")
  }

  writeFileSync(join(dir, ".oxlintrc.json"), json(files[".oxlintrc.json"]))
  writeFileSync(join(dir, ".oxfmtrc.json"), json(files[".oxfmtrc.json"]))
  writeFileSync(join(dir, "tsconfig.base.json"), json(files["tsconfig.base.json"]))
  writeFileSync(join(dir, ".claude/settings.json"), json(files[".claude/settings.json"]))
  writeFileSync(join(dir, ".editorconfig"), files[".editorconfig"])
  writeFileSync(join(dir, ".nvmrc"), files[".nvmrc"])

  execFileSync(
    "node",
    [join(plugin, "scripts/standard.mjs"), "lock", "--repo", dir, "--standard", join(plugin, "standard")],
    { stdio: "inherit" }
  )
  format(name, dir)
}

for (const name of readdirSync(join(root, "fixtures"))) {
  const dir = join(root, "fixtures", name)
  if (name === "scaffold") syncScaffold(name, dir)
  else syncPackage(name, dir)
}

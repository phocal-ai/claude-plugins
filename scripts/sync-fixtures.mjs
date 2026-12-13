// Writes the standard into every fixture under fixtures/: the rendered config files, the standard's scripts and
// devDependencies in package.json, and the lock with its checker copy. CI runs it and fails when the result
// differs from what is committed, then installs each fixture and runs its gate, so a change to the standard is
// proven on real tools before any repository receives it.
//
//   node scripts/sync-fixtures.mjs

import { execFileSync } from "node:child_process"
import { readFileSync, readdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

import { parseJsonc, render, resolveStandard } from "../plugins/standard/scripts/standard.mjs"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const plugin = join(root, "plugins/standard")
const json = (value) => `${JSON.stringify(value, null, 2)}\n`
const read = (path) => parseJsonc(readFileSync(path, "utf8"))

for (const name of readdirSync(join(root, "fixtures"))) {
  const dir = join(root, "fixtures", name)
  const declaration = read(join(dir, ".claude/standard.json"))
  const files = render(resolveStandard(join(plugin, "standard"), declaration.profiles))

  const pkg = read(join(dir, "package.json"))
  const wanted = files["package.json"]
  pkg.packageManager = `${wanted.packageManager}@10.28.0`
  pkg.scripts = { ...pkg.scripts, ...wanted.scripts, check: pkg.scripts.check }
  pkg.devDependencies = Object.fromEntries(
    Object.entries({ ...pkg.devDependencies, ...wanted.devDependencies }).toSorted(([a], [b]) => a.localeCompare(b))
  )
  writeFileSync(join(dir, "package.json"), json(pkg))

  writeFileSync(join(dir, ".oxlintrc.json"), json(files[".oxlintrc.json"]))
  writeFileSync(join(dir, ".oxfmtrc.json"), json(files[".oxfmtrc.json"]))
  writeFileSync(join(dir, "tsconfig.base.json"), json(files["tsconfig.base.json"]))
  writeFileSync(join(dir, ".claude/settings.json"), json(files[".claude/settings.json"]))
  writeFileSync(join(dir, ".editorconfig"), files[".editorconfig"])
  writeFileSync(join(dir, ".nvmrc"), files[".nvmrc"])

  execFileSync(
    "node",
    [join(plugin, "scripts/standard.mjs"), "lock", "--repo", dir, "--standard", join(plugin, "standard")],
    {
      stdio: "inherit"
    }
  )
  // Formatted by the fixture's own oxfmt once it is installed (CI installs before it syncs), as a repository's
  // formatter would leave them.
  try {
    execFileSync(join(dir, "node_modules/.bin/oxfmt"), ["--write", "."], { cwd: dir, stdio: "ignore" })
  } catch {
    process.stdout.write(`${name}: not installed, so not formatted; run pnpm install there first\n`)
  }
}

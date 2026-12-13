// Raises the standard's tool minimums to the newest releases on npm, within each tool's major version, and
// writes the version bump and CHANGELOG entry that go with it. A newer major is listed, never applied: it
// needs a person (and usually config changes) first. Run weekly by .github/workflows/upstream.yml.
//
//   node scripts/upstream.mjs            # writes the changes, prints a Markdown report
//   node scripts/upstream.mjs --dry-run  # prints the report only

import { execFileSync } from "node:child_process"
import { readFileSync, readdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { argv, stdout } from "node:process"
import { fileURLToPath } from "node:url"

import { compareVersions } from "../plugins/standard/scripts/standard.mjs"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const standardDir = join(root, "plugins/standard/standard")
const dryRun = argv.includes("--dry-run")
const files = [
  join(standardDir, "standard.json"),
  ...readdirSync(join(standardDir, "profiles")).map((f) => join(standardDir, "profiles", f))
]

const latest = (name) => execFileSync("npm", ["view", name, "version"], { encoding: "utf8" }).trim()
// Below 1.0 a minor can break too, but the fixtures run every raise on the real tools before a person merges
// it, so 0.x tools move freely; from 1.0 on, only within their major.
const major = (version) =>
  String(version)
    .replace(/^[^\d]*/, "")
    .split(".")[0]

const raised = []
const skipped = []
for (const file of files) {
  const doc = JSON.parse(readFileSync(file, "utf8"))
  // The tools the standard checks, and those its rendered config runs (turbo for the rendered `check`).
  const sections = [doc.check?.devDependencies, doc.render?.devDependencies].filter(Boolean)
  let changed = false
  for (const deps of sections) {
    for (const [name, range] of Object.entries(deps)) {
      const newest = latest(name)
      if (!(compareVersions(newest, range) > 0)) continue
      if (major(newest) !== major(range)) {
        skipped.push(`- \`${name}\` ${range} → ${newest} is a new major: raise it by hand after reading its changelog`)
        continue
      }
      const operator = /^[\^~]/.exec(range)?.[0] ?? ""
      deps[name] = `${operator}${newest}`
      raised.push(`- \`${name}\` ${range} → ${deps[name]}`)
      changed = true
    }
  }
  if (changed && !dryRun) writeFileSync(file, `${JSON.stringify(doc, null, 2)}\n`)
}

if (raised.length && !dryRun) {
  const basePath = join(standardDir, "standard.json")
  const base = JSON.parse(readFileSync(basePath, "utf8"))
  const [a, b] = base.version.split(".").map(Number)
  base.version = `${a}.${b + 1}.0`
  writeFileSync(basePath, `${JSON.stringify(base, null, 2)}\n`)
  const pluginPath = join(root, "plugins/standard/.claude-plugin/plugin.json")
  const plugin = JSON.parse(readFileSync(pluginPath, "utf8"))
  plugin.version = base.version
  writeFileSync(pluginPath, `${JSON.stringify(plugin, null, 2)}\n`)
  const changelogPath = join(root, "plugins/standard/CHANGELOG.md")
  const changelog = readFileSync(changelogPath, "utf8")
  const date = new Date().toISOString().slice(0, 10)
  const entry = `## ${base.version} (${date})\n\nTool minimums raised to the newest releases on npm.\n\n${raised.join("\n")}\n- Migration: \`/standard:apply\` raises the ranges and installs; fix what the new versions report, or record an override.\n\n`
  writeFileSync(changelogPath, changelog.replace(/\n## /, `\n${entry}## `))
}

stdout.write(
  [
    raised.length
      ? `Raised ${raised.length} tool minimum(s):\n\n${raised.join("\n")}`
      : "Every tool minimum is current.",
    skipped.length ? `\nNot applied:\n\n${skipped.join("\n")}` : ""
  ].join("\n") + "\n"
)

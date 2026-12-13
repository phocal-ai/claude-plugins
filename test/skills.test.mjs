// Static checks on what the plugins ship: every skill registers (frontmatter with a name matching its directory
// and a usable description), every path a skill or hook names inside its plugin exists, and each plugin's version
// matches the newest CHANGELOG entry. A skill that never registers, or points at a file that moved, fails silently
// in a user's session; here it fails CI.

import { existsSync, readdirSync, readFileSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { fileURLToPath } from "node:url"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..")
const PLUGINS = join(ROOT, "plugins")
const plugins = readdirSync(PLUGINS)

/** The skill directories of a plugin, as [name, absolute dir]. */
const skillsOf = (plugin) => {
  const dir = join(PLUGINS, plugin, "skills")
  return existsSync(dir) ? readdirSync(dir).map((name) => [name, join(dir, name)]) : []
}

/** Parses the simple `key: value` YAML frontmatter skills use; returns null when there is none. */
const frontmatter = (text) => {
  const match = /^---\n([\s\S]*?)\n---\n/.exec(text)
  if (!match) return null
  return Object.fromEntries(
    match[1].split("\n").map((line) => {
      const at = line.indexOf(":")
      return [line.slice(0, at).trim(), line.slice(at + 1).trim()]
    })
  )
}

/** Paths named as `${CLAUDE_PLUGIN_ROOT}/...` in a file, without the root and any trailing punctuation. */
const pluginPaths = (text) =>
  [...text.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}"?\/([\w./-]+)/g)].map((m) => m[1].replace(/[.]+$/, ""))

describe("plugin skills", () => {
  for (const plugin of plugins) {
    for (const [name, dir] of skillsOf(plugin)) {
      it(`${plugin}:${name} registers and its links resolve`, () => {
        const file = join(dir, "SKILL.md")
        assert.ok(existsSync(file), `${file} is missing`)
        const text = readFileSync(file, "utf8")
        const meta = frontmatter(text)
        assert.ok(meta, "no YAML frontmatter, so the skill never registers")
        assert.equal(meta.name, name, "the frontmatter name matches the directory")
        assert.ok(meta.description, "has a description")
        assert.ok(meta.description.length <= 1024, "the description fits Claude Code's 1024-character limit")
        assert.doesNotMatch(meta.description, /[<>]/, "the description has no angle brackets")
        assert.match(meta.description, /\bUse (when|for)\b/, "the description says when to use the skill")

        for (const path of pluginPaths(text)) {
          assert.ok(existsSync(join(PLUGINS, plugin, path)), `\${CLAUDE_PLUGIN_ROOT}/${path} does not exist`)
        }
        for (const [, target] of text.matchAll(/\]\(((?!https?:|#)[^)\s]+)\)/g)) {
          assert.ok(existsSync(resolve(dir, target)), `relative link ${target} does not exist`)
        }
      })
    }
  }
})

describe("plugin hooks", () => {
  for (const plugin of plugins) {
    const file = join(PLUGINS, plugin, "hooks/hooks.json")
    if (!existsSync(file)) continue
    it(`${plugin}: every hook command exists`, () => {
      const commands = Object.values(JSON.parse(readFileSync(file, "utf8")).hooks)
        .flat()
        .flatMap((entry) => entry.hooks.map((hook) => hook.command))
      assert.ok(commands.length > 0)
      for (const command of commands) {
        const paths = pluginPaths(command)
        assert.ok(paths.length > 0, `${command} does not run a file from the plugin`)
        for (const path of paths) assert.ok(existsSync(join(PLUGINS, plugin, path)), `${path} does not exist`)
      }
    })
  }
})

describe("plugin versions", () => {
  for (const plugin of plugins) {
    it(`${plugin}: plugin.json matches the newest CHANGELOG entry`, () => {
      const { version } = JSON.parse(readFileSync(join(PLUGINS, plugin, ".claude-plugin/plugin.json"), "utf8"))
      const changelog = readFileSync(join(PLUGINS, plugin, "CHANGELOG.md"), "utf8")
      assert.equal(/^## (\S+)/m.exec(changelog)?.[1], version)
    })
  }
})

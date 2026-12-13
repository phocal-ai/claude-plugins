// Static checks on what the plugins ship: every skill registers (frontmatter with a name matching its directory
// and a usable description that says when to use it), every path a skill or hook names inside its plugin exists, and each plugin's version
// matches the newest CHANGELOG entry. A skill that never registers, or points at a file that moved, fails silently
// in a user's session; here it fails CI.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { dirname, join, resolve } from "node:path"
import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { fileURLToPath } from "node:url"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..")
const PLUGINS = join(ROOT, "plugins")
/** The subdirectories of a directory, by name. */
const dirs = (dir) =>
  existsSync(dir) ? readdirSync(dir).filter((name) => statSync(join(dir, name)).isDirectory()) : []
const plugins = dirs(PLUGINS)

/** The skill directories of a plugin, as [name, absolute dir]. */
const skillsOf = (plugin) =>
  dirs(join(PLUGINS, plugin, "skills")).map((name) => [name, join(PLUGINS, plugin, "skills", name)])

/**
 * Parses the one-line `key: value` YAML frontmatter the skills here use, stripping surrounding quotes. A key whose
 * value is empty or a block indicator (`|`, `>`) maps to null, so a folded description fails as missing rather than
 * as some other check. Returns null when there is no frontmatter.
 */
const frontmatter = (text) => {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(text)
  if (!match) return null
  const entries = match[1]
    .split(/\r?\n/)
    .filter((line) => /^[\w-]+:/.test(line))
    .map((line) => {
      const at = line.indexOf(":")
      const value = line
        .slice(at + 1)
        .trim()
        .replace(/^(["'])(.*)\1$/, "$2")
      return [line.slice(0, at), value === "" || /^[|>]/.test(value) ? null : value]
    })
  return Object.fromEntries(entries)
}

/**
 * Paths named as `${CLAUDE_PLUGIN_ROOT}/...`, without the root and trailing punctuation. A path with a glob or a
 * placeholder (`new-*.mjs`, `<name>`, `{version}`) is cut back to its last whole directory.
 */
const pluginPaths = (text) =>
  [...text.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}"?\/([\w./*<>{}-]+)/g)].map(([, path]) => {
    const wild = path.search(/[*<>{}]/)
    const whole = wild === -1 ? path : path.slice(0, path.lastIndexOf("/", wild) + 1)
    return whole.replace(/[.]+$/, "")
  })

/** Relative link targets in markdown outside fenced code, without any `#anchor` or title. */
const relativeLinks = (text) =>
  [...text.replaceAll(/^```[\s\S]*?^```/gm, "").matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)]
    .map(([, target]) => target.replace(/#.*$/, ""))
    .filter((target) => target !== "" && !/^[a-z][\w+.-]*:/i.test(target))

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
        // House style, not a registration rule: Claude picks a skill by its description, so say when it applies.
        assert.match(meta.description, /\bUse (when|for)\b/, "the description says when to use the skill")

        for (const path of pluginPaths(text)) {
          assert.ok(existsSync(join(PLUGINS, plugin, path)), `\${CLAUDE_PLUGIN_ROOT}/${path} does not exist`)
        }
        for (const target of relativeLinks(text)) {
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
        .flatMap((entry) => entry.hooks.filter((hook) => hook.type === "command").map((hook) => hook.command))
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

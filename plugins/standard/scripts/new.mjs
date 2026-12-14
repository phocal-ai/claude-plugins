#!/usr/bin/env node
// Scaffolds a new repository on the standard: a pnpm and Turborepo monorepo whose config is rendered from the
// standard and whose starter packages are the same sources the plugin's fixtures run in CI, so a scaffold
// cannot drift from what the standard renders or from code that passes its gate.
//
//   node new.mjs --dir DIR --name NAME --profiles effect,node,react,next,tailwind [--standard DIR]
//
// Writes files only: no install, no git. /standard:new runs pnpm install, formats, vendors the Effect source
// for the effect profile and runs the gate. The directory must be empty (a .git directory is fine).

import { execFileSync } from "node:child_process"
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs"
import { dirname, join, relative, resolve } from "node:path"
import { argv, exit, stdout } from "node:process"
import { fileURLToPath } from "node:url"

import { merge, recommendedFor, render, resolveStandard } from "./standard.mjs"

const here = dirname(fileURLToPath(import.meta.url))

/** Files the standard seeds into a repository, which it then owns: never drift. Paths under standard/templates. */
export const TEMPLATES = { "REVIEW.md": "REVIEW.md", "steward/SKILL.md": ".claude/skills/steward/SKILL.md" }
/** Seeded as well when the repository has a UI (the `react` profile): the design rules and the line that points agents at them. */
export const UI_TEMPLATES = { "DESIGN.md": "DESIGN.md", "CLAUDE.md": "CLAUDE.md" }
const PLUGIN = join(here, "..")
const STARTERS = join(PLUGIN, "scaffold")
/** The scope the starter sources use for their own packages; replaced by the repository's name. */
const SCOPE = "@scaffold"

/** The pnpm version a new repository pins in `packageManager`; the fixtures pin the same. */
export const PNPM = "10.28.0"

/**
 * The profiles a scaffold uses for the ones asked for: `next` brings `react`, and a repository with a core
 * package (asked for with `effect` or `node`, or when nothing but `base` is asked for) runs it on Node from its
 * `.ts` sources, so it gets `node`.
 */
export const scaffoldProfiles = (requested) => {
  const set = new Set(requested.filter((p) => p !== "base"))
  if (set.has("next")) set.add("react")
  if (set.has("effect") || !set.has("react")) set.add("node")
  const order = ["effect", "node", "react", "next", "tailwind"]
  return ["base", ...order.filter((p) => set.has(p)), ...[...set].filter((p) => !order.includes(p))]
}

/** Which starter goes where, in order: a later starter for the same directory adds to an earlier one. */
const startersFor = (profiles) => {
  const has = (p) => profiles.includes(p)
  return [
    has("node") && !has("effect") && ["core", "packages/core"],
    has("effect") && ["core-effect", "packages/core"],
    has("react") && ["ui", "packages/ui"],
    has("next") && ["web", "apps/web"],
    has("next") && has("tailwind") && ["web-tailwind", "apps/web"]
  ].filter(Boolean)
}

const json = (value) => `${JSON.stringify(value, null, 2)}\n`

const sortKeys = (object) =>
  object === undefined
    ? undefined
    : Object.fromEntries(Object.entries(object).toSorted(([a], [b]) => a.localeCompare(b)))

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name)
    return statSync(path).isDirectory() ? walk(path) : [path]
  })

/**
 * Copies one starter into `to`, naming its packages with `scope`. A starter's package.json merges into the one
 * already there; every other file replaces its namesake.
 */
export const copyStarter = (starter, to, scope) => {
  const from = join(STARTERS, starter)
  for (const file of walk(from)) {
    const target = join(to, relative(from, file))
    const text = readFileSync(file, "utf8").replaceAll(`${SCOPE}/`, `${scope}/`)
    mkdirSync(dirname(target), { recursive: true })
    if (relative(from, file) === "package.json") {
      const existing = existsSync(target) ? JSON.parse(readFileSync(target, "utf8")) : {}
      const pkg = merge(existing, JSON.parse(text))
      pkg.dependencies = sortKeys(pkg.dependencies)
      pkg.devDependencies = sortKeys(pkg.devDependencies)
      writeFileSync(target, json(pkg))
    } else {
      writeFileSync(target, text)
    }
  }
}

/** The package.json a starter adds to, for the fixtures that run a starter's sources on their own. */
export const starterManifest = (starter) => JSON.parse(readFileSync(join(STARTERS, starter, "package.json"), "utf8"))

/** Copies a starter's sources (not its manifest or tsconfig) into a fixture. */
export const copyStarterSources = (starter, to, scope) => {
  for (const sub of ["src", "test"]) {
    const from = join(STARTERS, starter, sub)
    if (!existsSync(from)) continue
    cpSync(from, join(to, sub), { recursive: true })
    for (const file of walk(join(to, sub))) {
      writeFileSync(file, readFileSync(file, "utf8").replaceAll(`${SCOPE}/`, `${scope}/`))
    }
  }
}

const readme = (name, profiles, packages) => `# ${name}

A pnpm and Turborepo monorepo on the phocal-ai engineering standard (profiles: ${profiles.join(", ")}), scaffolded by \`/standard:new\`.

## Layout

${packages.map((dir) => `- \`${dir}\``).join("\n")}

## Commands

\`\`\`bash
pnpm install
pnpm check      # the gate: format check, the standard's drift check, then lint, typecheck and test through turbo
pnpm format     # format everything
pnpm lint:fix   # apply oxlint's fixes
\`\`\`

\`.claude/standard.json\` declares the standard this repository follows; \`.claude/standard.mjs check\` runs offline in the gate. Change it with \`/standard:apply\` and \`/standard:override\`, never by editing \`.claude/standard.lock.json\` or \`.claude/standard.mjs\` by hand.
`

const ci = `name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

permissions:
  contents: read

concurrency:
  group: ci-\${{ github.event.pull_request.number || github.run_id }}
  cancel-in-progress: true

jobs:
  check:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v7
      - uses: pnpm/action-setup@v6
      - uses: actions/setup-node@v7
        with:
          node-version-file: .nvmrc
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm check
`

const gitignore = (profiles) =>
  [
    "node_modules/",
    ".turbo/",
    "dist/",
    "coverage/",
    "*.tsbuildinfo",
    ".DS_Store",
    ".env*",
    "!.env.example",
    ...(profiles.includes("next") ? [".next/", "out/", "next-env.d.ts"] : [])
  ].join("\n") + "\n"

/**
 * Writes a new repository into `dir`. `overrides` go into `.claude/standard.json` as they are (the fixtures use
 * one to skip vendoring Effect); a real repository starts with none. Returns the profiles it used.
 */
export const scaffold = ({
  dir,
  name,
  profiles: requested,
  standardDir = join(PLUGIN, "standard"),
  overrides = []
}) => {
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(name)) {
    throw new Error(`"${name}" is not a valid package name: use lowercase letters, digits, ".", "_" and "-"`)
  }
  const profiles = scaffoldProfiles(requested)
  const standard = resolveStandard(standardDir, profiles)
  // The recommended setup for what the scaffold is: its profiles are the only signal before any file exists.
  const recommended = recommendedFor(dir, standard, { profiles, overrides })
  const files = render(standard, recommended)
  const scope = `@${name}`
  const starters = startersFor(profiles)
  const packages = [...new Set(starters.map(([, to]) => to))]
  mkdirSync(dir, { recursive: true })

  const wanted = files["package.json"]
  const nodeTypes = profiles.includes("node") ? { "@types/node": "^24.0.0" } : {}
  writeFileSync(
    join(dir, "package.json"),
    json({
      name,
      private: true,
      type: "module",
      scripts: {
        ...wanted.scripts,
        typecheck: "turbo run typecheck",
        test: "turbo run test"
      },
      devDependencies: sortKeys({ ...wanted.devDependencies, ...nodeTypes }),
      engines: { node: `>=${standard.check.runtime.node}` },
      packageManager: `${wanted.packageManager}@${PNPM}`
    })
  )
  writeFileSync(join(dir, "pnpm-workspace.yaml"), "packages:\n  - apps/*\n  - packages/*\n")
  writeFileSync(join(dir, "turbo.json"), json(files["turbo.json"]))
  writeFileSync(join(dir, ".oxlintrc.json"), json(files[".oxlintrc.json"]))
  writeFileSync(join(dir, ".oxfmtrc.json"), json(files[".oxfmtrc.json"]))
  writeFileSync(join(dir, "tsconfig.base.json"), json(files["tsconfig.base.json"]))
  writeFileSync(join(dir, ".editorconfig"), files[".editorconfig"])
  writeFileSync(join(dir, ".nvmrc"), files[".nvmrc"])
  writeFileSync(join(dir, ".gitignore"), gitignore(profiles))
  writeFileSync(
    join(dir, ".gitattributes"),
    `* text=auto eol=lf\n${profiles.includes("effect") ? "repos/** linguist-generated\n" : ""}`
  )
  writeFileSync(join(dir, "README.md"), readme(name, profiles, packages))
  mkdirSync(join(dir, ".github/workflows"), { recursive: true })
  writeFileSync(join(dir, ".github/workflows/ci.yml"), ci)
  mkdirSync(join(dir, ".claude"), { recursive: true })
  writeFileSync(join(dir, ".claude/settings.json"), json(files[".claude/settings.json"]))
  if (files[".mcp.json"] !== undefined) writeFileSync(join(dir, ".mcp.json"), json(files[".mcp.json"]))
  const templates = { ...TEMPLATES, ...(profiles.includes("react") ? UI_TEMPLATES : {}) }
  for (const [from, to] of Object.entries(templates)) {
    mkdirSync(dirname(join(dir, to)), { recursive: true })
    cpSync(join(standardDir, "templates", from), join(dir, to))
  }
  writeFileSync(
    join(dir, ".claude/standard.json"),
    json({
      profiles,
      files: {},
      gate: "pnpm check",
      hooks: { formatOnEdit: true, checkOnStop: true },
      overrides,
      additions: []
    })
  )

  for (const [starter, to] of starters) copyStarter(starter, join(dir, to), scope)

  execFileSync(process.execPath, [join(here, "standard.mjs"), "lock", "--repo", dir, "--standard", standardDir], {
    stdio: "ignore"
  })
  return { profiles, packages, recommended: recommended.filter((setup) => !setup.optedOut).map((setup) => setup.name) }
}

// ----------------------------------------------------------------------------------------------- CLI

const options = (args) => {
  const out = {}
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith("--")) out[args[i].slice(2)] = args[++i]
  }
  return out
}

const main = () => {
  const opts = options(argv.slice(2))
  if (opts.dir === undefined) {
    stdout.write(
      "Usage: new.mjs --dir DIR [--name NAME] [--profiles effect,node,react,next,tailwind] [--standard DIR]\n"
    )
    exit(2)
  }
  const dir = resolve(opts.dir)
  const present = existsSync(dir) ? readdirSync(dir).filter((f) => f !== ".git") : []
  if (present.length)
    throw new Error(`${dir} is not empty (${present.slice(0, 5).join(", ")}); scaffold into a new directory`)
  const name = opts.name ?? dir.split("/").at(-1)
  const { profiles, packages, recommended } = scaffold({
    dir,
    name,
    profiles: (opts.profiles ?? "").split(",").filter(Boolean),
    ...(opts.standard === undefined ? {} : { standardDir: resolve(opts.standard) })
  })
  stdout.write(
    `Scaffolded ${name} in ${dir}: profiles ${profiles.join(", ")}; packages ${packages.join(", ")}; recommended setup ${recommended.join(", ") || "none"}.\n`
  )
}

if (argv[1] !== undefined && resolve(argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main()
  } catch (error) {
    stdout.write(`new: ${error instanceof Error ? error.message : String(error)}\n`)
    exit(2)
  }
}

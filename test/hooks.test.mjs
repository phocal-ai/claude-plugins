// Tests for plugins/standard/hooks/verify-before-stop.sh, driven in scratch git repositories: when the Stop hook
// blocks, when it stays quiet, and that odd untracked entries never crash it.

import { execFileSync, spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { fileURLToPath } from "node:url"

const HOOK = join(dirname(fileURLToPath(import.meta.url)), "../plugins/standard/hooks/verify-before-stop.sh")

const repo = (declaration, { verifySkill = "verify" } = {}) => {
  const dir = mkdtempSync(join(tmpdir(), "stop-hook-"))
  const git = (...args) => execFileSync("git", args, { cwd: dir, stdio: "ignore" })
  git("init", "-q")
  git("config", "user.email", "test@example.com")
  git("config", "user.name", "test")
  git("config", "commit.gpgsign", "false")
  mkdirSync(join(dir, ".claude"))
  mkdirSync(join(dir, "node_modules"))
  writeFileSync(join(dir, ".gitignore"), "node_modules\n")
  writeFileSync(join(dir, ".claude/standard.json"), JSON.stringify(declaration))
  if (verifySkill) {
    mkdirSync(join(dir, `.claude/skills/${verifySkill}`), { recursive: true })
    writeFileSync(join(dir, `.claude/skills/${verifySkill}/SKILL.md`), `---\nname: ${verifySkill}\n---\n`)
  }
  git("add", "-A")
  git("commit", "-qm", "init")
  return dir
}

/** Records the current HEAD and time as where session s1 started, as the SessionStart hook does. */
const startSession = (dir, base = execFileSync("git", ["rev-parse", "HEAD"], { cwd: dir, encoding: "utf8" }).trim()) =>
  writeFileSync(join(dir, ".git/standard-session-s1"), `${base} ${Math.floor(Date.now() / 1000)}\n`)

/** Runs the hook; returns its decision ("block" or "") and reason, and fails on a non-zero exit. */
const stop = (dir, { active = false, env = {}, session = "s1" } = {}) => {
  // The hook skips itself in GitHub Actions, so the runner's GITHUB_ACTIONS must not reach it.
  const { GITHUB_ACTIONS: _, ...inherited } = process.env
  const result = spawnSync("bash", [HOOK], {
    env: { ...inherited, ...env },
    input: JSON.stringify({ cwd: dir, stop_hook_active: active, session_id: session }),
    encoding: "utf8"
  })
  assert.equal(result.status, 0, result.stderr)
  if (result.stdout.trim() === "") return { decision: "", reason: "" }
  return JSON.parse(result.stdout)
}

/** Commits a change with the given message, optionally with an older committer date. */
const commit = (dir, message, date) => {
  writeFileSync(join(dir, "b.ts"), `${message}\n`)
  execFileSync("git", ["add", "-A"], { cwd: dir })
  const env = date ? { ...process.env, GIT_COMMITTER_DATE: date, GIT_AUTHOR_DATE: date } : process.env
  execFileSync("git", ["commit", "-qm", message], { cwd: dir, env })
}

describe("Stop hook", () => {
  it("stays quiet on a clean tree", () => {
    const dir = repo({ gate: "true" })
    assert.equal(stop(dir).decision, "")
    rmSync(dir, { recursive: true })
  })

  it("asks for the proof bar once per tree state when a verify skill exists", () => {
    const dir = repo({ gate: "true" })
    writeFileSync(join(dir, "a.ts"), "1\n")
    const first = stop(dir)
    assert.equal(first.decision, "block")
    assert.match(first.reason, /Proof bar/)
    assert.match(first.reason, /\/verify \(/)
    assert.equal(stop(dir).decision, "", "the same tree is not asked again")
    writeFileSync(join(dir, "a.ts"), "2\n")
    assert.equal(stop(dir).decision, "block", "a changed tree is asked again")
    assert.equal(stop(dir, { active: true }).decision, "")
    writeFileSync(join(dir, "a.ts"), "3\n")
    assert.equal(stop(dir, { env: { GITHUB_ACTIONS: "true" } }).decision, "", "skipped in GitHub Actions")
    rmSync(dir, { recursive: true })
  })

  it("names a verify 1.x skill by its own name", () => {
    const dir = repo({ gate: "true" }, { verifySkill: "verify-app" })
    writeFileSync(join(dir, "a.ts"), "1\n")
    assert.match(stop(dir).reason, /\/verify-app \(/)
    rmSync(dir, { recursive: true })
  })

  it("prefers verify when a verify 1.x skill is also present", () => {
    const dir = repo({ gate: "true" })
    mkdirSync(join(dir, ".claude/skills/verify-app"), { recursive: true })
    writeFileSync(join(dir, ".claude/skills/verify-app/SKILL.md"), "---\nname: verify-app\n---\n")
    writeFileSync(join(dir, "a.ts"), "1\n")
    assert.match(stop(dir).reason, /\/verify \(/)
    rmSync(dir, { recursive: true })
  })

  it("does not ask for the proof bar without a verify skill, or with proofOnStop off", () => {
    for (const [declaration, options] of [
      [{ gate: "true" }, { verifySkill: false }],
      [{ gate: "true", hooks: { proofOnStop: false } }, {}]
    ]) {
      const dir = repo(declaration, options)
      writeFileSync(join(dir, "a.ts"), "1\n")
      assert.equal(stop(dir).decision, "")
      rmSync(dir, { recursive: true })
    }
  })

  it("blocks on a failing gate with its output and the proof bar, unless checkOnStop is off", () => {
    const failing = repo({ gate: "echo boom; false" })
    writeFileSync(join(failing, "a.ts"), "1\n")
    const { decision, reason } = stop(failing)
    assert.equal(decision, "block")
    assert.match(reason, /boom/)
    assert.match(reason, /Proof bar/)
    rmSync(failing, { recursive: true })

    const off = repo({ gate: "false", hooks: { checkOnStop: false } })
    writeFileSync(join(off, "a.ts"), "1\n")
    assert.equal(stop(off).decision, "")
    rmSync(off, { recursive: true })
  })

  it("logs instead of blocking in observe mode", () => {
    const failing = repo({ gate: "echo boom; false", hooks: { checkOnStop: "observe" } })
    writeFileSync(join(failing, "a.ts"), "1\n")
    assert.equal(stop(failing).decision, "")
    assert.match(readFileSync(join(failing, ".git/standard-hooks.log"), "utf8"), /"hook":"checkOnStop".*boom/)
    rmSync(failing, { recursive: true })

    const proof = repo({ gate: "true", hooks: { proofOnStop: "observe" } })
    writeFileSync(join(proof, "a.ts"), "1\n")
    assert.equal(stop(proof).decision, "")
    assert.match(readFileSync(join(proof, ".git/standard-hooks.log"), "utf8"), /"hook":"proofOnStop"/)
    rmSync(proof, { recursive: true })
  })

  it("asks this session's unpushed commits for a Verified-by trailer only when stampCommits is on", () => {
    const off = repo({ gate: "true" })
    startSession(off)
    commit(off, "change")
    assert.equal(stop(off).decision, "")
    rmSync(off, { recursive: true })

    const enforce = repo({ gate: "true", hooks: { stampCommits: "enforce" } })
    startSession(enforce)
    commit(enforce, "unstamped change")
    const first = stop(enforce)
    assert.equal(first.decision, "block")
    assert.match(first.reason, /unstamped change/)
    assert.doesNotMatch(first.reason, /init/, "commits from before the session are left alone")
    assert.equal(stop(enforce).decision, "", "the same HEAD is not asked again")
    commit(enforce, "stamped change\n\nVerified-by: pnpm check")
    const again = stop(enforce)
    assert.equal(again.decision, "block", "a new HEAD is asked again")
    assert.doesNotMatch(again.reason, /^\S+ stamped change$/m, "a stamped commit is not listed")
    assert.match(again.reason, /^\S+ unstamped change$/m, "the unstamped commit is still listed")
    assert.equal(stop(enforce, { session: "other" }).decision, "", "a session with no start record is not asked")
    rmSync(enforce, { recursive: true })

    const observe = repo({ gate: "true", hooks: { stampCommits: "observe" } })
    startSession(observe)
    commit(observe, "unstamped change")
    assert.equal(stop(observe).decision, "")
    assert.match(readFileSync(join(observe, ".git/standard-hooks.log"), "utf8"), /"hook":"stampCommits"/)
    rmSync(observe, { recursive: true })
  })

  it("carries the stamp request along with a failing gate, and asks it without node_modules", () => {
    const failing = repo({ gate: "echo boom; false", hooks: { stampCommits: "enforce" } })
    startSession(failing)
    commit(failing, "unstamped change")
    writeFileSync(join(failing, "a.ts"), "dirty\n")
    const { decision, reason } = stop(failing)
    assert.equal(decision, "block")
    assert.match(reason, /boom/)
    assert.match(reason, /Verified-by/)
    rmSync(failing, { recursive: true })

    const bare = repo({ gate: "true", hooks: { stampCommits: "enforce" } })
    rmSync(join(bare, "node_modules"), { recursive: true })
    startSession(bare)
    commit(bare, "unstamped change")
    assert.match(stop(bare).reason, /unstamped change/)
    rmSync(bare, { recursive: true })
  })

  it("carries the stamp request along with the proof request", () => {
    const dir = repo({ gate: "true", hooks: { stampCommits: "enforce" } })
    startSession(dir)
    commit(dir, "unstamped change")
    writeFileSync(join(dir, "a.ts"), "dirty\n")
    const { decision, reason } = stop(dir)
    assert.equal(decision, "block")
    assert.match(reason, /verify/i)
    assert.match(reason, /^\S+ unstamped change$/m)
    rmSync(dir, { recursive: true })
  })

  it("leaves merges, merged-in and pre-session commits out of the stamp request", () => {
    const dir = repo({ gate: "true", hooks: { stampCommits: "enforce" } })
    const git = (...args) => execFileSync("git", args, { cwd: dir, stdio: "ignore" })
    git("checkout", "-qb", "old")
    commit(dir, "old branch work", "2020-01-01T00:00:00Z")
    git("checkout", "-q", "-")
    startSession(dir)
    git("merge", "-q", "--no-ff", "-m", "merge old", "old")
    assert.equal(stop(dir).decision, "", "a merge and the commits it brings in are not asked")
    git("checkout", "-q", "old")
    assert.equal(stop(dir).decision, "", "an existing branch's commits are not asked")
    commit(dir, "session work")
    commit(dir, "skewed clock", "2020-01-02T00:00:00Z")
    const { reason } = stop(dir)
    assert.match(reason, /^\S+ session work$/m, "an older-dated commit on top does not hide session work")
    assert.doesNotMatch(reason, /old branch work/)
    rmSync(dir, { recursive: true })
  })

  it("finds the session record from a worktree, and reads a record without a start time", () => {
    const dir = repo({ gate: "true", hooks: { stampCommits: "enforce" } })
    writeFileSync(
      join(dir, ".git/standard-session-s1"),
      execFileSync("git", ["rev-parse", "HEAD"], { cwd: dir, encoding: "utf8" })
    )
    const tree = `${dir}-tree`
    execFileSync("git", ["worktree", "add", "-q", "-b", "side", tree], { cwd: dir })
    commit(tree, "worktree work")
    assert.match(stop(tree).reason, /^\S+ worktree work$/m)
    rmSync(tree, { recursive: true })
    rmSync(dir, { recursive: true })
  })

  it("keeps the gate running when the recorded session HEAD no longer resolves", () => {
    const dir = repo({ gate: "echo boom; false", hooks: { stampCommits: "enforce" } })
    startSession(dir, "0123456789abcdef0123456789abcdef01234567")
    writeFileSync(join(dir, "a.ts"), "dirty\n")
    const { decision, reason } = stop(dir)
    assert.equal(decision, "block")
    assert.match(reason, /boom/)
    assert.doesNotMatch(reason, /Verified-by/)
    rmSync(dir, { recursive: true })
  })

  it("hashes untracked symlinks, broken links and nested repositories without crashing", () => {
    const dir = repo({ gate: "true" })
    symlinkSync("missing", join(dir, "broken"))
    mkdirSync(join(dir, "real"))
    writeFileSync(join(dir, "real/x"), "x\n")
    symlinkSync("real", join(dir, "dirlink"))
    mkdirSync(join(dir, "nested"))
    execFileSync("git", ["init", "-q"], { cwd: join(dir, "nested") })
    assert.equal(stop(dir).decision, "block")
    rmSync(dir, { recursive: true })
  })
})

const START = join(dirname(fileURLToPath(import.meta.url)), "../plugins/standard/hooks/install-on-start.sh")

/** A repository on the standard with no node_modules, and a fake pnpm that records its arguments. */
const fresh = (declaration, pnpmBody = 'echo "$@" > "$PWD/pnpm-called"') => {
  const dir = mkdtempSync(join(tmpdir(), "start-hook-"))
  execFileSync("git", ["init", "-q"], { cwd: dir })
  mkdirSync(join(dir, ".claude"))
  writeFileSync(join(dir, ".claude/standard.json"), JSON.stringify(declaration))
  writeFileSync(join(dir, "package.json"), "{}\n")
  const bin = join(dir, ".bin")
  mkdirSync(bin)
  writeFileSync(join(bin, "pnpm"), `#!/bin/bash\n${pnpmBody}\n`, { mode: 0o755 })
  return { dir, bin }
}

/** Runs the SessionStart hook; returns the context it adds ("" for none), failing on a non-zero exit. */
const start = (dir, bin, env = {}) => {
  const { CLAUDE_CODE_REMOTE: _, ...inherited } = process.env
  const result = spawnSync("bash", [START], {
    env: { ...inherited, PATH: `${bin}:${process.env.PATH}`, ...env },
    input: JSON.stringify({ cwd: dir, hook_event_name: "SessionStart" }),
    encoding: "utf8"
  })
  assert.equal(result.status, 0, result.stderr)
  if (result.stdout.trim() === "") return ""
  return JSON.parse(result.stdout).hookSpecificOutput.additionalContext
}

describe("SessionStart hook", () => {
  it("installs with a frozen lockfile in a cloud session without node_modules", () => {
    const { dir, bin } = fresh({})
    assert.match(start(dir, bin, { CLAUDE_CODE_REMOTE: "true" }), /Installed/)
    assert.equal(
      execFileSync("cat", [join(dir, "pnpm-called")], { encoding: "utf8" }).trim(),
      "install --frozen-lockfile"
    )
    rmSync(dir, { recursive: true })
  })

  it("reports a failed install instead of failing the session", () => {
    const { dir, bin } = fresh({}, "echo lockfile mismatch; exit 1")
    assert.match(start(dir, bin, { CLAUDE_CODE_REMOTE: "true" }), /failed[\s\S]*lockfile mismatch/)
    rmSync(dir, { recursive: true })
  })

  it("only tells a local session the hooks are idle", () => {
    const { dir, bin } = fresh({})
    assert.match(start(dir, bin), /idle/)
    assert.throws(() => execFileSync("cat", [join(dir, "pnpm-called")], { stdio: "ignore" }))
    rmSync(dir, { recursive: true })
  })

  it("leaves a repository that has not adopted the standard alone", () => {
    const { dir, bin } = fresh({})
    rmSync(join(dir, ".claude/standard.json"))
    assert.equal(start(dir, bin, { CLAUDE_CODE_REMOTE: "true" }), "")
    assert.throws(() => execFileSync("cat", [join(dir, "pnpm-called")], { stdio: "ignore" }))
    rmSync(dir, { recursive: true })
  })

  it("records the HEAD and time a session starts from, once, even without package.json", () => {
    const { dir, bin } = fresh({})
    rmSync(join(dir, "package.json"))
    execFileSync(
      "git",
      ["-c", "user.email=t@example.com", "-c", "user.name=t", "commit", "-q", "--allow-empty", "-m", "a"],
      { cwd: dir }
    )
    const run = () =>
      spawnSync("bash", [START], {
        input: JSON.stringify({ cwd: dir, session_id: "abc" }),
        env: { ...process.env, PATH: `${bin}:${process.env.PATH}` }
      })
    run()
    const head = execFileSync("git", ["rev-parse", "HEAD"], { cwd: dir, encoding: "utf8" })
    const record = readFileSync(join(dir, ".git/standard-session-abc"), "utf8")
    assert.match(record, new RegExp(`^${head.trim()} \\d+\\n$`))
    execFileSync(
      "git",
      ["-c", "user.email=t@example.com", "-c", "user.name=t", "commit", "-q", "--allow-empty", "-m", "b"],
      { cwd: dir }
    )
    run()
    assert.equal(
      readFileSync(join(dir, ".git/standard-session-abc"), "utf8"),
      record,
      "a resumed session keeps its record"
    )
    rmSync(dir, { recursive: true })
  })

  it("does nothing with node_modules present or installOnStart off", () => {
    const installed = fresh({})
    mkdirSync(join(installed.dir, "node_modules"))
    assert.equal(start(installed.dir, installed.bin, { CLAUDE_CODE_REMOTE: "true" }), "")
    rmSync(installed.dir, { recursive: true })

    const off = fresh({ hooks: { installOnStart: false } })
    assert.equal(start(off.dir, off.bin, { CLAUDE_CODE_REMOTE: "true" }), "")
    rmSync(off.dir, { recursive: true })
  })
})

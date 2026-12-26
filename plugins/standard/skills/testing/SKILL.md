---
name: testing
description: The first principles of testing in phocal-ai repositories, whatever the language: state what must hold, see every check fail once, make a run replay from its seed, never wait on real time, treat faults and kills as normal input, prove it in the running app, and how much testing a change deserves. Use when planning, writing or reviewing tests, simulations, fuzzers, formal models or evals, when a test fails or flakes, and when deciding whether a change is proven.
---

A test is evidence for a claim. Before writing one, know the claim, how it could be false, and whether this test would notice. Everything below follows from that.

A repository's own CLAUDE.md, RULES.md or rules add to these principles and win where they differ. The "In practice" lines come from [ot-gateway](https://github.com/phocal-ai/ot-gateway), which runs unattended for months on small machines, so it tests harder than most code needs to. The last principle says how to choose.

## The principles

### 1. Say what must hold before you test it

Write the rule in plain words first: "every value we accepted is delivered, or dropped and counted". Then test the rule, not the implementation's steps. State the limits as well: what may arrive twice, what a power cut may lose. A promise nobody wrote down is one nobody checks. When no test holds a rule, say so and why.

### 2. A check counts once you have seen it fail

A green check can mean the code is right or that the check is blind. Break something on purpose to find out which.

- A bug fix comes with a test that fails without the fix. Run it both ways.
- For an ordinary example test, once is enough: watch it fail before the code exists, or with a wrong expected value.
- A new invariant, simulation, model, fuzzer or grader gets planted bugs: change the code in one realistic way at a time, and require the check to catch each one. Run the unchanged code through the same check, which must pass.
- When a planted bug survives, improve the check. Don't swap in an easier bug.

In practice: one planted bug committed rows only when the database closed. It passed every clean restart, and only a simulated kill found it.

### 3. A run that tested nothing fails

Zero cases, a filter that matched no file, a skipped suite, a fault that never fired: each looks like success. Count what the run came across and fail when it missed what it exists for. A long simulation asserts that every kind of fault happened, and happened while there was something to lose.

### 4. The same input gives the same run

A failure you cannot replay is a rumour. Pass time, randomness, scheduling and I/O in from outside, draw them all from one seed, and print the seed when a run fails. Then test the replay itself: run one seed twice, the second time on a busy machine, and compare everything the run produced.

A simulated part that lacks a call fails with that call's name. It never falls back to the real one, which would quietly let the outside world back in.

In practice: four copies of one seed, side by side, once accepted three different numbers of values, because opening a database waited on real files while virtual time ran on.

### 5. Wait for a signal, never for time

A sleep is a guess about how fast a machine is. Wait for the event itself, or move a virtual clock. Before you move that clock, wait until the code under test is waiting on it. Every wait still has a deadline, so a hang fails with a message.

### 6. Run the real code and replace only the edges

Replace the network, the disk, the clock and the process. Keep everything between them real. Each replacement is a claim about the real thing, so check it: make the same calls on both and compare. For a protocol or a file format, also test against an implementation someone else wrote, because your own client and server share your misreadings of the spec.

### 7. Faults are normal input

Whatever is outside the process will refuse, hang, answer late, answer twice, answer something else, or go away and come back. Disks fill up. Processes are killed between any two steps.

- **Stopped is not killed, and killed is not a power cut.** A clean stop runs the cleanup. A kill runs none of it but keeps what the operating system was already given. A power cut can also lose writes that were never synced to the disk. Test the ones you promise to survive.
- **Hanging is not refusing.** A peer that accepts the connection and then goes silent finds the missing deadlines.
- **Aim the faults.** Random faults rarely land in the moment that matters. Place some where state is at risk: while a queue drains, or between a write and its confirmation.
- **Bytes from outside never crash a decoder.** Fuzz it, and return an error for any input.

### 8. Use the cheapest layer that can see the bug

Each layer sees what the others cannot, so know what yours is blind to.

| Layer                  | Sees                                                 | Blind to                                             |
| ---------------------- | ---------------------------------------------------- | ---------------------------------------------------- |
| Types and lint         | Whole classes of mistakes, on every line             | Behaviour                                            |
| Example test           | One case you thought of                              | The cases you did not                                |
| Property test, fuzzing | One law over many inputs                             | Order and timing between parts                       |
| Formal model           | Every order of events in the design, up to a bound   | Whether the code follows the design                  |
| Simulation             | The real code under seeded orders, faults and time   | What the simulated edges get wrong, orders not drawn |
| Interop                | A misread spec                                       | Rare timing                                          |
| Running app, soak      | The real build with a real network, disk and process | Rare orders, and it cannot be replayed exactly       |

Prefer a small simulation of one mechanism to a big one of the whole system. When a seed takes under a second, thousands run each night and a failure is short enough to read.

In practice: small simulations of config saves, upgrades and one connection found nine rare bugs in code that already had unit tests and formal models.

### 9. Find a bug once, keep it for good

Every failure leaves something the ordinary test run replays: the shrunk input as an example test, the bytes in a corpus, the seed, or the recording from the field. Then write the smallest test that shows the cause, since a seed stops reaching the bug when the code around it changes. A seed is kept because it failed, never picked because it passes.

### 10. Never make a check weaker to make it pass

A failing check is right until you have shown that it is wrong. Don't skip it, retry it, give it more time, lower its run count or pin a lucky seed. A flaky test is a bug in the test or in the code, so find the cause. If you can't, the last resort is to remove the test openly, in a commit that says why and what it was meant to cover, never to leave it there muted. When a limit or a check does have to change, change it openly with the reason, apart from the change it was blocking where you can. Counts of known debt, such as sleeps left in tests, only go down.

### 11. A passing gate is not proof that it works

Tests show that the parts do what the tests say. Run the change the way a person uses it, and look at the result. Say what you ran and what you saw. Say just as plainly what you did not check, and which failures you believe have nothing to do with the change and why.

### 12. Judge fuzzy output by a person's verdict

A prompt, an agent or a heuristic has no single right answer, but it still needs a measure.

- Collect real cases and have a person say what the right outcome was.
- Grade with a script wherever one can decide.
- Hold some cases out, picked by a rule and not by hand. A change that helps only the cases you worked on has learned those cases.
- Measure before and after, against a committed baseline.
- Count noise as well as misses. A tool that is right but never quiet gets ignored.

### 13. Spend where failure hurts

Testing costs time on every change, so match it to what a failure costs and how soon someone would notice. The table says what the usual case deserves. It is not a minimum: go below it when a failure is cheap and seen at once, and say so.

| The change                                                      | Usually enough                                                                    |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Glue, copy, layout                                              | The gate and a look at the running app                                            |
| Logic with a few cases                                          | Example tests                                                                     |
| A bug fix                                                       | A test that fails without the fix                                                 |
| A codec, parser or serializer                                   | Property tests, spec examples, a fuzz corpus                                      |
| A call to something outside the process                         | Tests with it refusing, hanging and answering late                                |
| Stored data that must survive                                   | Kills between the steps, a full disk, data an older version wrote                 |
| Two actors on the same state, retries across a restart, a queue | A small seeded simulation with planted bugs, and a formal model if one is at hand |
| A prompt, an agent, a heuristic                                 | An eval with held-out cases                                                       |

Fast checks run on every change. Where a repository has the slower ones, new seeds, long fuzzing and planted bugs run at night and a soak runs before a release; a small change is no reason to build them. What the night finds becomes a fast check (principle 9).

## Before you call it done

- Which claim does each new test hold, and did you see it fail once?
- Which fault would hurt most here, and does a test cause it?
- Would the run go red if it had tested nothing?
- Can someone else replay a failure from what the run prints?
- What did you not check?

## Where the details are

- Property tests and flaky tests in TypeScript: the `typescript` skill of this plugin.
- `TestClock`, `it.effect` and `it.prop`: the `effect` skill of this plugin.
- Proof in the running app, and faults driven against it: the repository's own `verify` skill, made by `/verify:create` from the `verify` plugin.
- Most of the layers in one repository: [How ot-gateway is verified](https://github.com/phocal-ai/ot-gateway/blob/main/docs/verification.md).

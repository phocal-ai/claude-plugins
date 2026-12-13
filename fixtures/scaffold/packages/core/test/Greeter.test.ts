import { describe, expect, it } from "@effect/vitest"
import { Effect } from "effect"

import { Greeter, GreeterLive } from "../src/Greeter.ts"

describe("Greeter", () => {
  it.effect("greets a name", () =>
    Effect.gen(function* () {
      const greeter = yield* Greeter
      expect(yield* greeter.greet("Ada")).toBe("Hello, Ada")
    }).pipe(Effect.provide(GreeterLive))
  )

  it.effect("fails with UnknownName on an empty name", () =>
    Effect.gen(function* () {
      const greeter = yield* Greeter
      const error = yield* Effect.flip(greeter.greet(" "))
      expect(error._tag).toBe("UnknownName")
    }).pipe(Effect.provide(GreeterLive))
  )
})

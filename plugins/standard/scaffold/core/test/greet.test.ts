import { describe, expect, it } from "vitest"

import { greet } from "../src/greet.ts"

describe("greet", () => {
  it("greets a name", () => {
    expect(greet("Ada")).toBe("Hello, Ada")
  })

  it("refuses an empty name", () => {
    expect(() => greet(" ")).toThrow(RangeError)
  })
})

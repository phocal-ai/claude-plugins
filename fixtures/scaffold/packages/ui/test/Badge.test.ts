import { describe, expect, it } from "vitest"

import { badgeClass } from "../src/Badge"

describe("badgeClass", () => {
  it("gives each tone its own classes", () => {
    expect(badgeClass("warning")).not.toBe(badgeClass("neutral"))
  })
})

import { renderToString } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { Button } from "../src/Button"

describe("Button", () => {
  it("renders UI SDK's button with its slot and a button type", () => {
    const html = renderToString(<Button>Save</Button>)
    expect(html).toContain('data-slot="button"')
    expect(html).toContain('type="button"')
  })
})

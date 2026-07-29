import { describe, expect, it } from "vitest"

import type { Color } from "@open-pencil/core/scene-graph"

import { cssColor } from "./color"

describe("cssColor", () => {
  it("renders legacy colors without alpha as opaque", () => {
    const color = { b: 67 / 255, g: 106 / 255, r: 237 / 255 } as Color

    expect(cssColor(color)).toBe("rgba(237, 106, 67, 1)")
  })

  it("preserves explicit transparency", () => {
    expect(cssColor({ a: 0, b: 0, g: 0, r: 1 })).toBe("rgba(255, 0, 0, 0)")
  })
})

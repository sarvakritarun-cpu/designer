import { describe, expect, it } from "vitest"

import type { Color } from "@open-pencil/core/scene-graph"

import {
  colorChannels,
  colorFromChannels,
  colorFromHex,
  colorsEqual,
  colorToHex,
  normalizeColor,
} from "./color-picker"

describe("color picker conversions", () => {
  it("normalizes all scene color channels", () => {
    expect(normalizeColor({ a: 2, b: -1, g: 0.5, r: Number.NaN })).toEqual({
      a: 1,
      b: 0,
      g: 0.5,
      r: 0,
    })
  })

  it("treats legacy colors without alpha as opaque", () => {
    expect(
      normalizeColor({ b: 67 / 255, g: 106 / 255, r: 237 / 255 } as Color)
    ).toEqual({
      a: 1,
      b: 67 / 255,
      g: 106 / 255,
      r: 237 / 255,
    })
  })

  it("parses short and alpha hex values", () => {
    expect(colorFromHex("#0f8", 0.4)).toEqual({
      a: 0.4,
      b: 0.5333333333333333,
      g: 1,
      r: 0,
    })
    expect(colorFromHex("FF000080", 1)).toEqual({
      a: 0.5019607843137255,
      b: 0,
      g: 0,
      r: 1,
    })
    expect(colorFromHex("not-a-color", 1)).toBeNull()
  })

  it("round-trips RGB values and clamps alpha", () => {
    const source = { a: 0.25, b: 0.75, g: 0.5, r: 0.25 }
    const channels = colorChannels(source, "RGB")
    const result = colorFromChannels("RGB", channels.values, 150)

    expect(result.a).toBe(1)
    expect(result.r).toBeCloseTo(64 / 255)
    expect(result.g).toBeCloseTo(128 / 255)
    expect(result.b).toBeCloseTo(191 / 255)
  })

  it("converts HSL hue wrapping into the scene RGB model", () => {
    const result = colorFromChannels("HSL", [-120, 100, 50], 50)
    expect(result).toEqual({ a: 0.5, b: 1, g: 0, r: 0 })
    expect(colorToHex(result)).toBe("#0000FF")
  })

  it("compares colors using a rendering-safe tolerance", () => {
    expect(
      colorsEqual({ a: 1, b: 0, g: 0, r: 0.5 }, { a: 1, b: 0, g: 0, r: 0.5001 })
    ).toBe(true)
  })
})

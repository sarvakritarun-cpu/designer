import {
  convertHslToRgb,
  convertRgbToHsl,
  formatHex,
  parse,
  type Hsl,
  type Rgb,
} from "culori"

import type { Color } from "@open-pencil/core/scene-graph"

export type ColorMode = "HEX" | "HSL" | "RGB"

export type ColorChannels = {
  alpha: number
  values: number[]
}

export function clamp(value: number, min: number, max: number) {
  if (!Number.isFinite(value)) {
    return min
  }
  return Math.max(min, Math.min(max, value))
}

export function normalizeColor(color: Color): Color {
  return {
    a: clamp(color.a ?? 1, 0, 1),
    b: clamp(color.b, 0, 1),
    g: clamp(color.g, 0, 1),
    r: clamp(color.r, 0, 1),
  }
}

function culoriRgb(color: Color): Rgb {
  return {
    alpha: color.a,
    b: color.b,
    g: color.g,
    mode: "rgb",
    r: color.r,
  }
}

function appColor(color: Rgb, fallbackAlpha = 1): Color {
  return normalizeColor({
    a: color.alpha ?? fallbackAlpha,
    b: color.b,
    g: color.g,
    r: color.r,
  })
}

export function colorToHex(color: Color) {
  return formatHex(culoriRgb(color)).toUpperCase()
}

export function colorToRgba255(color: Color) {
  const normalized = normalizeColor(color)
  return {
    a: normalized.a,
    b: Math.round(normalized.b * 255),
    g: Math.round(normalized.g * 255),
    r: Math.round(normalized.r * 255),
  }
}

export function colorChannels(color: Color, mode: ColorMode): ColorChannels {
  const normalized = normalizeColor(color)
  if (mode === "HSL") {
    const hsl = convertRgbToHsl(culoriRgb(normalized))
    return {
      alpha: Math.round(normalized.a * 100),
      values: [
        Math.round(hsl.h ?? 0),
        Math.round(hsl.s * 100),
        Math.round(hsl.l * 100),
      ],
    }
  }

  const rgb = colorToRgba255(normalized)
  return {
    alpha: Math.round(normalized.a * 100),
    values: [rgb.r, rgb.g, rgb.b],
  }
}

export function colorFromChannels(
  mode: Exclude<ColorMode, "HEX">,
  values: number[],
  alpha: number
): Color {
  const normalizedAlpha = clamp(alpha, 0, 100) / 100
  if (mode === "HSL") {
    const hsl: Hsl = {
      alpha: normalizedAlpha,
      h: (((values[0] ?? 0) % 360) + 360) % 360,
      l: clamp(values[2] ?? 0, 0, 100) / 100,
      mode: "hsl",
      s: clamp(values[1] ?? 0, 0, 100) / 100,
    }
    return appColor(convertHslToRgb(hsl), normalizedAlpha)
  }

  return normalizeColor({
    a: normalizedAlpha,
    b: clamp(values[2] ?? 0, 0, 255) / 255,
    g: clamp(values[1] ?? 0, 0, 255) / 255,
    r: clamp(values[0] ?? 0, 0, 255) / 255,
  })
}

export function colorFromHex(value: string, fallbackAlpha: number) {
  const input = value.trim()
  const parsed = parse(input.startsWith("#") ? input : `#${input}`)
  if (!parsed) {
    return null
  }

  const rgb = parsed.mode === "rgb" ? parsed : null
  if (!rgb) {
    return null
  }
  return appColor(rgb, fallbackAlpha)
}

export function colorsEqual(left: Color, right: Color, epsilon = 1 / 1024) {
  return (
    Math.abs(left.r - right.r) <= epsilon &&
    Math.abs(left.g - right.g) <= epsilon &&
    Math.abs(left.b - right.b) <= epsilon &&
    Math.abs(left.a - right.a) <= epsilon
  )
}

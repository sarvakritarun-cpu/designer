import { useMemo, useState } from "react"

import { colorToCSS, parseColor } from "@open-pencil/core/color"
import type { Color, Fill } from "@open-pencil/core/scene-graph"

export type GradientSubtype =
  | "GRADIENT_ANGULAR"
  | "GRADIENT_DIAMOND"
  | "GRADIENT_LINEAR"
  | "GRADIENT_RADIAL"

export type GradientStop = NonNullable<Fill["gradientStops"]>[number]
export type GradientTransform = NonNullable<Fill["gradientTransform"]>

export const GRADIENT_SUBTYPES: { label: string; value: GradientSubtype }[] = [
  { label: "Linear", value: "GRADIENT_LINEAR" },
  { label: "Radial", value: "GRADIENT_RADIAL" },
  { label: "Angular", value: "GRADIENT_ANGULAR" },
  { label: "Diamond", value: "GRADIENT_DIAMOND" },
]

export const DEFAULT_GRADIENT_TRANSFORMS: Record<
  GradientSubtype,
  GradientTransform
> = {
  GRADIENT_ANGULAR: { m00: 0.5, m01: 0, m02: 0.5, m10: 0, m11: 0.5, m12: 0.5 },
  GRADIENT_DIAMOND: { m00: 0.5, m01: 0, m02: 0.5, m10: 0, m11: 0.5, m12: 0.5 },
  GRADIENT_LINEAR: { m00: 1, m01: 0, m02: 0, m10: 0, m11: 0, m12: 0.5 },
  GRADIENT_RADIAL: { m00: 0.5, m01: 0, m02: 0.5, m10: 0, m11: 0.5, m12: 0.5 },
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

function sortedStops(stops: GradientStop[]) {
  return stops.slice().sort((a, b) => a.position - b.position)
}

export function useGradientStops(fill: Fill, onUpdate: (fill: Fill) => void) {
  const [activeStopIndex, setActiveStopIndex] = useState(0)
  const stops = fill.gradientStops ?? []
  const subtype = fill.type as GradientSubtype

  const activeColor = useMemo<Color>(() => {
    if (!stops.length) {
      return fill.color
    }
    return (
      stops[clamp(activeStopIndex, 0, stops.length - 1)]?.color ?? fill.color
    )
  }, [activeStopIndex, fill.color, stops])

  const barBackground = useMemo(() => {
    if (!stops.length) {
      return ""
    }
    return `linear-gradient(to right, ${stops
      .map((stop) => `${colorToCSS(stop.color)} ${stop.position * 100}%`)
      .join(", ")})`
  }, [stops])

  function emitStops(nextStops: GradientStop[]) {
    onUpdate({ ...fill, gradientStops: nextStops })
  }

  function setSubtype(type: GradientSubtype) {
    if (type === fill.type) {
      return
    }
    onUpdate({
      ...fill,
      gradientTransform: DEFAULT_GRADIENT_TRANSFORMS[type],
      type,
    })
  }

  function selectStop(index: number) {
    setActiveStopIndex(clamp(index, 0, Math.max(0, stops.length - 1)))
  }

  function addStop() {
    const nextStops = [...stops]
    const position =
      nextStops.length >= 2
        ? (nextStops[nextStops.length - 2].position +
            nextStops[nextStops.length - 1].position) /
          2
        : 0.5
    nextStops.push({ color: { ...activeColor }, position })
    const sorted = sortedStops(nextStops)
    setActiveStopIndex(sorted.findIndex((stop) => stop.position === position))
    emitStops(sorted)
  }

  function removeStop(index: number) {
    if (stops.length <= 2 || !stops[index]) {
      return
    }
    const nextStops = stops.filter((_, stopIndex) => stopIndex !== index)
    setActiveStopIndex(clamp(activeStopIndex, 0, nextStops.length - 1))
    emitStops(nextStops)
  }

  function updateStopPosition(index: number, position: number) {
    const stop = stops[index]
    if (!stop) {
      return
    }
    const nextStops = stops.slice()
    nextStops[index] = { ...stop, position: clamp(position / 100, 0, 1) }
    emitStops(nextStops)
  }

  function updateStopColor(index: number, hex: string) {
    const stop = stops[index]
    if (!stop) {
      return
    }
    try {
      const color = parseColor(hex.startsWith("#") ? hex : `#${hex}`)
      const nextStops = stops.slice()
      nextStops[index] = { ...stop, color: { ...color, a: stop.color.a } }
      emitStops(nextStops)
    } catch {
      // Invalid user input is ignored to keep the primitive renderless.
    }
  }

  function updateStopOpacity(index: number, opacity: number) {
    const stop = stops[index]
    if (!stop) {
      return
    }
    const nextStops = stops.slice()
    nextStops[index] = {
      ...stop,
      color: { ...stop.color, a: clamp(opacity / 100, 0, 1) },
    }
    emitStops(nextStops)
  }

  function updateActiveColor(color: Color) {
    const index = clamp(activeStopIndex, 0, Math.max(0, stops.length - 1))
    const stop = stops[index]
    if (!stop) {
      return
    }
    const nextStops = stops.slice()
    nextStops[index] = { ...stop, color }
    emitStops(nextStops)
  }

  function dragStop(index: number, position: number) {
    const stop = stops[index]
    if (!stop) {
      return
    }
    const nextStops = stops.slice()
    nextStops[index] = { ...stop, position: clamp(position, 0, 1) }
    emitStops(nextStops)
  }

  return {
    activeColor,
    activeStopIndex,
    barBackground,
    stops,
    subtype,
    subtypes: GRADIENT_SUBTYPES,
    actions: {
      addStop,
      dragStop,
      removeStop,
      selectStop,
      setSubtype,
      updateActiveColor,
      updateStopColor,
      updateStopOpacity,
      updateStopPosition,
    },
  }
}

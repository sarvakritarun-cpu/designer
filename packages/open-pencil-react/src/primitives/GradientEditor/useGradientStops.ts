import { useMemo, useRef, useState } from "react"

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

function cloneFill(fill: Fill): Fill {
  return {
    ...fill,
    color: { ...fill.color },
    gradientStops: fill.gradientStops?.map((stop) => ({
      color: { ...stop.color },
      position: stop.position,
    })),
    gradientTransform: fill.gradientTransform
      ? { ...fill.gradientTransform }
      : undefined,
  }
}

function interpolateStopColor(stops: GradientStop[], position: number): Color {
  const ordered = sortedStops(stops)
  const left =
    ordered
      .slice()
      .reverse()
      .find((stop) => stop.position <= position) ?? ordered[0]
  const right =
    ordered.find((stop) => stop.position >= position) ?? ordered.at(-1)
  if (!left && !right) {
    return { a: 1, b: 0, g: 0, r: 0 }
  }
  if (!left || !right || left === right || left.position === right.position) {
    return { ...(left ?? right)!.color }
  }

  const amount = clamp(
    (position - left.position) / (right.position - left.position),
    0,
    1
  )
  return {
    a: left.color.a + (right.color.a - left.color.a) * amount,
    b: left.color.b + (right.color.b - left.color.b) * amount,
    g: left.color.g + (right.color.g - left.color.g) * amount,
    r: left.color.r + (right.color.r - left.color.r) * amount,
  }
}

export type GradientEditorUpdateOptions = {
  onCommit?: (fill: Fill, previousFill: Fill, label: string) => void
  onPreview?: (fill: Fill) => void
}

export function useGradientStops(
  fill: Fill,
  onUpdate: (fill: Fill) => void,
  options: GradientEditorUpdateOptions = {}
) {
  const [activeStopIndex, setActiveStopIndex] = useState(0)
  const dragOriginal = useRef<Fill | null>(null)
  const dragLatest = useRef<Fill | null>(null)
  const stops = useMemo(() => fill.gradientStops ?? [], [fill.gradientStops])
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
    return `linear-gradient(to right, ${sortedStops(stops)
      .map((stop) => `${colorToCSS(stop.color)} ${stop.position * 100}%`)
      .join(", ")})`
  }, [stops])

  function emitStops(nextStops: GradientStop[]) {
    onUpdate({ ...fill, gradientStops: nextStops })
  }

  function previewFill(nextFill: Fill) {
    if (options.onPreview) {
      options.onPreview(nextFill)
    } else {
      onUpdate(nextFill)
    }
  }

  function commitFill(nextFill: Fill, previousFill: Fill, label: string) {
    if (options.onCommit) {
      options.onCommit(nextFill, previousFill, label)
    } else if (options.onPreview) {
      onUpdate(nextFill)
    }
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
    const ordered = sortedStops(stops)
    let position = 0.5
    if (ordered.length >= 2) {
      let widestGap = -1
      for (let index = 1; index < ordered.length; index += 1) {
        const left = ordered[index - 1]!
        const right = ordered[index]!
        const gap = right.position - left.position
        if (gap > widestGap) {
          widestGap = gap
          position = (left.position + right.position) / 2
        }
      }
    }
    addStopAt(position)
  }

  function addStopAt(position: number) {
    const nextPosition = clamp(position, 0, 1)
    const nextStop = {
      color: interpolateStopColor(stops, nextPosition),
      position: nextPosition,
    }
    const nextStops = sortedStops([...stops, nextStop])
    setActiveStopIndex(nextStops.indexOf(nextStop))
    emitStops(nextStops)
  }

  function removeStop(index: number) {
    if (stops.length <= 2 || !stops[index]) {
      return
    }
    const activeStop = stops[activeStopIndex]
    const nextStops = stops.filter((_, stopIndex) => stopIndex !== index)
    const retainedIndex = activeStop ? nextStops.indexOf(activeStop) : -1
    setActiveStopIndex(
      retainedIndex >= 0 ? retainedIndex : clamp(index, 0, nextStops.length - 1)
    )
    emitStops(nextStops)
  }

  function updateStopPosition(index: number, position: number) {
    const stop = stops[index]
    if (!stop) {
      return
    }
    const movedStop = { ...stop, position: clamp(position / 100, 0, 1) }
    const nextStops = stops.slice()
    nextStops[index] = movedStop
    const sorted = sortedStops(nextStops)
    setActiveStopIndex(sorted.indexOf(movedStop))
    emitStops(sorted)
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

  function previewStopColor(index: number, color: Color) {
    const stop = stops[index]
    if (!stop) {
      return
    }
    const nextStops = stops.slice()
    nextStops[index] = { ...stop, color }
    previewFill({ ...fill, gradientStops: nextStops })
  }

  function commitStopColor(index: number, color: Color, previousColor: Color) {
    const stop = stops[index]
    if (!stop) {
      return
    }
    const nextStops = stops.slice()
    nextStops[index] = { ...stop, color }
    const previousStops = nextStops.slice()
    previousStops[index] = { ...nextStops[index], color: previousColor }
    commitFill(
      { ...fill, gradientStops: nextStops },
      { ...fill, gradientStops: previousStops },
      "Update gradient stop color"
    )
  }

  function beginStopDrag(index: number) {
    if (!stops[index]) {
      return
    }
    dragOriginal.current = cloneFill(fill)
    dragLatest.current = cloneFill(fill)
    selectStop(index)
  }

  function dragStop(index: number, position: number) {
    const base = dragLatest.current ?? fill
    const baseStops = base.gradientStops ?? []
    const stop = baseStops[index]
    if (!stop) {
      return
    }
    const nextStops = baseStops.slice()
    nextStops[index] = { ...stop, position: clamp(position, 0, 1) }
    const nextFill = { ...base, gradientStops: nextStops }
    dragLatest.current = nextFill
    previewFill(nextFill)
  }

  function endStopDrag(index: number, remove = false) {
    const original = dragOriginal.current
    const latest = dragLatest.current
    dragOriginal.current = null
    dragLatest.current = null
    if (!original || !latest) {
      return
    }

    const latestStops = latest.gradientStops ?? []
    const activeStop = latestStops[index]
    if (!activeStop) {
      return
    }

    const nextStops =
      remove && latestStops.length > 2
        ? latestStops.filter((_, stopIndex) => stopIndex !== index)
        : sortedStops(latestStops)
    if (remove && latestStops.length > 2) {
      setActiveStopIndex(clamp(index - 1, 0, nextStops.length - 1))
    } else {
      setActiveStopIndex(nextStops.indexOf(activeStop))
    }
    commitFill(
      { ...latest, gradientStops: nextStops },
      original,
      remove ? "Remove gradient stop" : "Move gradient stop"
    )
  }

  function cancelStopDrag() {
    const original = dragOriginal.current
    dragOriginal.current = null
    dragLatest.current = null
    if (original) {
      previewFill(original)
    }
  }

  function nudgeStop(index: number, delta: number) {
    const stop = stops[index]
    if (!stop) {
      return
    }
    updateStopPosition(index, (stop.position + delta) * 100)
  }

  function reverseStops() {
    const activeStop = stops[activeStopIndex]
    const nextStops = sortedStops(
      stops.map((stop) => ({ ...stop, position: 1 - stop.position }))
    )
    if (activeStop) {
      const reversedPosition = 1 - activeStop.position
      setActiveStopIndex(
        nextStops.findIndex(
          (stop) =>
            stop.color === activeStop.color &&
            stop.position === reversedPosition
        )
      )
    }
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
      addStopAt,
      beginStopDrag,
      cancelStopDrag,
      commitStopColor,
      dragStop,
      endStopDrag,
      nudgeStop,
      previewStopColor,
      removeStop,
      reverseStops,
      selectStop,
      setSubtype,
      updateActiveColor,
      updateStopColor,
      updateStopOpacity,
      updateStopPosition,
    },
  }
}

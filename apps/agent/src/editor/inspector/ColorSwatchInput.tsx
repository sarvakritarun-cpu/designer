import { useEffect, useRef, useState } from "react"
import RcColorPicker, {
  type Color as RcColor,
} from "@rc-component/color-picker"
import "@rc-component/color-picker/assets/index.css"
import { Pipette } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@workspace/ui/components/select"
import type { Color } from "@open-pencil/core/scene-graph"

import { cssColor } from "../utils/color"
import {
  colorChannels,
  colorFromChannels,
  colorFromHex,
  colorsEqual,
  colorToHex,
  colorToRgba255,
  normalizeColor,
  type ColorMode,
} from "../utils/color-picker"
import "./color-picker.css"

const CHANNEL_LABELS = {
  HSL: ["H", "S", "L"],
  RGB: ["R", "G", "B"],
} as const

const CHECKERBOARD = {
  backgroundColor: "#fff",
  backgroundImage:
    "linear-gradient(45deg, #d6d6d6 25%, transparent 25%), linear-gradient(-45deg, #d6d6d6 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #d6d6d6 75%), linear-gradient(-45deg, transparent 75%, #d6d6d6 75%)",
  backgroundPosition: "0 0, 0 4px, 4px -4px, -4px 0px",
  backgroundSize: "8px 8px",
}

function fromRcColor(color: RcColor): Color {
  const rgba = color.toRgb()
  return normalizeColor({
    a: rgba.a,
    b: Number(rgba.b) / 255,
    g: Number(rgba.g) / 255,
    r: Number(rgba.r) / 255,
  })
}

function pickerValue(color: Color) {
  const rgba = colorToRgba255(color)
  return { a: rgba.a, b: rgba.b, g: rgba.g, r: rgba.r }
}

function NumericChannel({
  label,
  max,
  min = 0,
  onCommit,
  value,
}: {
  label: string
  max: number
  min?: number
  onCommit: (value: number) => void
  value: number
}) {
  const [draft, setDraft] = useState(String(value))
  const cancelled = useRef(false)
  const focused = useRef(false)

  useEffect(() => {
    if (!focused.current) {
      setDraft(String(value))
    }
  }, [value])

  function commit() {
    const parsed = Number(draft)
    if (!Number.isFinite(parsed)) {
      setDraft(String(value))
      return
    }
    const next = Math.max(min, Math.min(max, parsed))
    setDraft(String(Math.round(next)))
    onCommit(next)
  }

  return (
    <label className="min-w-0 space-y-1">
      <span className="block text-center text-ui-meta text-editor-text-muted">
        {label}
      </span>
      <Input
        aria-label={`${label} color channel`}
        className="h-7 min-w-0 appearance-none px-1 text-center tabular-nums [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        inputMode="decimal"
        max={max}
        min={min}
        onBlur={() => {
          focused.current = false
          if (cancelled.current) {
            cancelled.current = false
            setDraft(String(value))
            return
          }
          commit()
        }}
        onChange={(event) => setDraft(event.target.value)}
        onFocus={() => {
          cancelled.current = false
          focused.current = true
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.currentTarget.blur()
          }
          if (event.key === "Escape") {
            event.preventDefault()
            cancelled.current = true
            setDraft(String(value))
            event.currentTarget.blur()
          }
        }}
        step={1}
        type="number"
        value={draft}
      />
    </label>
  )
}

type EyeDropperResult = { sRGBHex: string }
type EyeDropperConstructor = new () => {
  open: () => Promise<EyeDropperResult>
}

function eyeDropperConstructor() {
  return (window as unknown as { EyeDropper?: EyeDropperConstructor })
    .EyeDropper
}

export function ColorSwatchInput({
  color,
  label,
  onCommit,
  onPreview,
  onUpdate,
}: {
  color: Color
  label: string
  onCommit?: (color: Color, previous: Color) => void
  onPreview?: (color: Color) => void
  onUpdate?: (color: Color) => void
}) {
  const [mode, setMode] = useState<ColorMode>("HEX")
  const [open, setOpen] = useState(false)
  const [hexDraft, setHexDraft] = useState(colorToHex(color).slice(1))
  const [hexInvalid, setHexInvalid] = useState(false)
  const hexCancelled = useRef(false)
  const hexFocused = useRef(false)
  const interactionStart = useRef<Color | null>(null)
  const latestPreview = useRef(color)
  const normalized = normalizeColor(color)
  const channels = colorChannels(normalized, mode)

  useEffect(() => {
    const nextColor = normalizeColor(color)
    latestPreview.current = nextColor
    if (!hexFocused.current) {
      setHexDraft(colorToHex(nextColor).slice(1))
    }
  }, [color])

  function preview(nextColor: Color) {
    const next = normalizeColor(nextColor)
    interactionStart.current ??= normalized
    latestPreview.current = next
    if (onPreview) {
      onPreview(next)
    } else {
      onUpdate?.(next)
    }
  }

  function commit(nextColor: Color) {
    const next = normalizeColor(nextColor)
    const previous = interactionStart.current ?? normalized
    latestPreview.current = next
    interactionStart.current = null

    if (colorsEqual(previous, next)) {
      return
    }
    if (onCommit) {
      onCommit(next, previous)
    } else if (onPreview) {
      onUpdate?.(next)
    }
  }

  function updateChannel(index: number, value: number) {
    if (mode === "HEX") {
      return
    }
    const values = [...channels.values]
    values[index] = value
    const next = colorFromChannels(mode, values, channels.alpha)
    preview(next)
    commit(next)
  }

  function updateAlpha(value: number) {
    const next = { ...latestPreview.current, a: value / 100 }
    preview(next)
    commit(next)
  }

  function commitHex() {
    const next = colorFromHex(hexDraft, normalized.a)
    if (!next) {
      setHexInvalid(true)
      return
    }
    setHexInvalid(false)
    setHexDraft(colorToHex(next).slice(1))
    preview(next)
    commit(next)
  }

  async function pickFromScreen() {
    const EyeDropper = eyeDropperConstructor()
    if (!EyeDropper) {
      return
    }
    try {
      const result = await new EyeDropper().open()
      const next = colorFromHex(result.sRGBHex, normalized.a)
      if (next) {
        preview(next)
        commit(next)
      }
    } catch {
      // The browser rejects when the user cancels the eyedropper.
    }
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && interactionStart.current) {
      commit(latestPreview.current)
    }
    setOpen(nextOpen)
  }

  return (
    <Popover onOpenChange={handleOpenChange} open={open}>
      <PopoverTrigger
        render={
          <button
            aria-label={label}
            className="relative grid size-7 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-editor-control border border-editor-border transition-[border-color,box-shadow] duration-150 outline-none focus-visible:border-editor-focus focus-visible:ring-3 focus-visible:ring-editor-focus/25"
            style={CHECKERBOARD}
            type="button"
          />
        }
      >
        <span
          aria-hidden="true"
          className="absolute inset-0.5 rounded-[calc(var(--radius-editor-control)-2px)]"
          style={{ backgroundColor: cssColor(normalized) }}
        />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label={`${label} picker`}
        className="w-64 gap-3 p-3"
        initialFocus={false}
        side="right"
        sideOffset={8}
      >
        <RcColorPicker
          className="editor-color-picker"
          onChange={(nextColor) => preview(fromRcColor(nextColor))}
          onChangeComplete={(nextColor) => commit(fromRcColor(nextColor))}
          value={pickerValue(normalized)}
        />

        <div className="grid grid-cols-[4.5rem_1fr] gap-2">
          <Select
            onValueChange={(value) => setMode(value as ColorMode)}
            value={mode}
          >
            <SelectTrigger
              aria-label="Color format"
              className="w-full"
              size="sm"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="start">
              <SelectItem value="HEX">Hex</SelectItem>
              <SelectItem value="RGB">RGB</SelectItem>
              <SelectItem value="HSL">HSL</SelectItem>
            </SelectContent>
          </Select>
          {mode === "HEX" ? (
            <label className="relative min-w-0">
              <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-ui-control text-editor-text-muted">
                #
              </span>
              <Input
                aria-invalid={hexInvalid}
                aria-label="Hex color"
                className="h-7 pl-6 font-mono uppercase"
                maxLength={8}
                onBlur={() => {
                  hexFocused.current = false
                  if (hexCancelled.current) {
                    hexCancelled.current = false
                    setHexInvalid(false)
                    setHexDraft(colorToHex(normalized).slice(1))
                    return
                  }
                  commitHex()
                }}
                onChange={(event) => {
                  setHexInvalid(false)
                  setHexDraft(event.target.value.replace(/^#/, ""))
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.currentTarget.blur()
                  }
                  if (event.key === "Escape") {
                    event.preventDefault()
                    hexCancelled.current = true
                    setHexInvalid(false)
                    setHexDraft(colorToHex(normalized).slice(1))
                    event.currentTarget.blur()
                  }
                }}
                onFocus={() => {
                  hexCancelled.current = false
                  hexFocused.current = true
                }}
                spellCheck={false}
                value={hexDraft}
              />
            </label>
          ) : (
            <div className="grid grid-cols-3 gap-1.5">
              {channels.values.map((value, index) => (
                <NumericChannel
                  key={`${mode}-${index}`}
                  label={CHANNEL_LABELS[mode][index] ?? String(index + 1)}
                  max={
                    mode === "HSL" && index === 0
                      ? 360
                      : mode === "HSL"
                        ? 100
                        : 255
                  }
                  onCommit={(nextValue) => updateChannel(index, nextValue)}
                  value={value}
                />
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_4.5rem] items-end gap-2">
          <NumericChannel
            label="Opacity"
            max={100}
            onCommit={updateAlpha}
            value={Math.round(normalized.a * 100)}
          />
          {eyeDropperConstructor() ? (
            <Button
              aria-label="Pick color from screen"
              className="w-full"
              onClick={pickFromScreen}
              size="sm"
              type="button"
              variant="secondary"
            >
              <Pipette className="size-3.5" />
              Pick
            </Button>
          ) : (
            <div />
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}

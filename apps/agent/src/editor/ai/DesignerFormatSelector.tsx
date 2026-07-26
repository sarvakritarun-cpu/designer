"use client"

import {
  GRAPHIC_DESIGN_FORMAT_PRESETS,
  type GraphicDesignFormatSelection,
} from "@workspace/agent-contracts"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@workspace/ui/components/popover"
import { Check, ChevronDown, Ratio } from "lucide-react"
import { useMemo, useState } from "react"

const FORMAT_OPTIONS = [
  {
    description: "Infer a supported format from your prompt",
    id: "auto",
    label: "Auto",
  },
  ...GRAPHIC_DESIGN_FORMAT_PRESETS.map((preset) => ({
    description: `${preset.width} × ${preset.height} · ${preset.aspectRatio}`,
    id: preset.id,
    label: preset.label,
  })),
] as const

export function DesignerFormatSelector({
  disabled,
  onValueChange,
  value,
}: {
  disabled: boolean
  onValueChange: (format: GraphicDesignFormatSelection) => void
  value: GraphicDesignFormatSelection
}) {
  const [open, setOpen] = useState(false)
  const selectedFormat = useMemo(
    () => FORMAT_OPTIONS.find((format) => format.id === value),
    [value]
  )

  return (
    <Popover onOpenChange={setOpen} open={open}>
      <PopoverTrigger
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label="Choose graphic format"
        className="flex h-7 max-w-28 items-center gap-1.5 rounded-full px-2 text-ui-meta text-editor-text-muted transition-colors hover:bg-editor-control-active hover:text-editor-text disabled:cursor-not-allowed disabled:opacity-35"
        disabled={disabled}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault()
            setOpen(true)
          }
        }}
        role="combobox"
      >
        <Ratio className="size-3 shrink-0 opacity-70" />
        <span className="truncate font-medium">
          {selectedFormat?.label ?? "Auto"}
        </span>
        <ChevronDown className="size-3 shrink-0 opacity-60" />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-64 gap-0 p-1.5"
        side="top"
        sideOffset={8}
      >
        <div aria-label="Graphic formats" role="listbox">
          {FORMAT_OPTIONS.map((format) => (
            <button
              aria-selected={format.id === value}
              className="flex w-full items-start gap-2 rounded-editor-control px-2.5 py-2 text-left transition-colors outline-none hover:bg-editor-control-hover focus-visible:bg-editor-control-active"
              key={format.id}
              onClick={() => {
                onValueChange(format.id)
                setOpen(false)
              }}
              role="option"
              type="button"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-ui-control font-medium text-editor-text">
                  {format.label}
                </span>
                <span className="mt-0.5 block text-ui-meta text-editor-text-muted">
                  {format.description}
                </span>
              </span>
              {format.id === value ? (
                <Check className="mt-0.5 size-3.5 shrink-0 text-editor-text" />
              ) : null}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}

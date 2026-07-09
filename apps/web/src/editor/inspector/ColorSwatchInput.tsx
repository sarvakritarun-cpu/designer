import { ColorInputRoot } from "@workspace/open-pencil-react"
import type { Color } from "@open-pencil/core/scene-graph"

import { cssColor } from "../utils/color"

export function ColorSwatchInput({
  color,
  label,
  onUpdate,
}: {
  color: Color
  label: string
  onUpdate: (color: Color) => void
}) {
  return (
    <ColorInputRoot color={color} onUpdate={onUpdate}>
      {({ actions, hex }) => (
        <label className="relative grid size-7 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-editor-control border border-editor-border bg-editor-control transition-[border-color,box-shadow] duration-150 focus-within:border-editor-focus focus-within:ring-3 focus-within:ring-editor-focus/25">
          <span
            aria-hidden="true"
            className="size-5 rounded-sm"
            style={{ backgroundColor: cssColor(color) }}
          />
          <input
            aria-label={label}
            className="absolute inset-0 cursor-pointer opacity-0"
            onChange={(event) => actions.updateFromHex(event.target.value)}
            type="color"
            value={hex.startsWith("#") ? hex : `#${hex}`}
          />
        </label>
      )}
    </ColorInputRoot>
  )
}

import { useState } from "react"
import { FileDown } from "lucide-react"

import { useSelectionState } from "@workspace/open-pencil-react"

import { EditorExportPanel } from "../export/EditorExportPanel"
import { ToolButton } from "./ToolButton"

export function ToolbarExportMenu() {
  const [open, setOpen] = useState(false)
  const selection = useSelectionState()

  if (selection.hasSelection) {
    return null
  }

  return (
    <div className="relative">
      <ToolButton label="Export" onClick={() => setOpen((value) => !value)}>
        <FileDown />
      </ToolButton>
      {open && (
        <div
          className="absolute top-full right-0 z-40 mt-2 w-72 rounded-2xl border border-border/80 bg-popover/95 p-3 text-popover-foreground shadow-xl backdrop-blur"
          data-testid="page-export-menu"
        >
          <EditorExportPanel compact />
        </div>
      )}
    </div>
  )
}

import type { ReactNode } from "react"
import {
  Circle,
  Frame,
  Hand,
  Minus,
  MousePointer2,
  PanelTop,
  PenTool,
  Square,
  Star,
  Triangle,
  Type,
} from "lucide-react"

import type { EditorToolDef, Tool } from "@workspace/open-pencil-react"

const TOOL_ICONS: Partial<Record<Tool, ReactNode>> = {
  ELLIPSE: <Circle />,
  FRAME: <Frame />,
  HAND: <Hand />,
  LINE: <Minus />,
  PEN: <PenTool />,
  POLYGON: <Triangle />,
  RECTANGLE: <Square />,
  SECTION: <PanelTop />,
  SELECT: <MousePointer2 />,
  STAR: <Star />,
  TEXT: <Type />,
}

export function toolIcon(tool: EditorToolDef) {
  return TOOL_ICONS[tool.key] ?? <Square />
}

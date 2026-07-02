import { useMemo, type ReactNode } from "react"
import {
  Hand,
  Maximize2,
  MousePointer2,
  Scan,
  ZoomIn,
  ZoomOut,
} from "lucide-react"

import {
  CanvasRoot,
  OpenPencilProvider,
  createEditor,
  useSelectionState,
  useViewportState,
  type Editor,
} from "@workspace/open-pencil-react"
import { Button } from "@workspace/ui/components/button"
import type { Fill, Stroke } from "@open-pencil/core/scene-graph"

function solidFill(r: number, g: number, b: number, a = 1): Fill {
  return {
    type: "SOLID",
    color: { r, g, b, a },
    opacity: 1,
    visible: true,
  }
}

function solidStroke(r: number, g: number, b: number, a = 1): Stroke {
  return {
    color: { r, g, b, a },
    opacity: 1,
    visible: true,
    weight: 3,
    align: "INSIDE",
  }
}

function createDemoEditor() {
  const editor = createEditor({
    getViewportSize: () => ({
      width: window.innerWidth,
      height: window.innerHeight,
    }),
  })

  const cardId = editor.createShape("RECTANGLE", 120, 120, 280, 180)
  editor.updateNode(cardId, {
    name: "Blue card",
    cornerRadius: 22,
    fills: [solidFill(0.16, 0.42, 0.96)],
    strokes: [solidStroke(0.08, 0.18, 0.42)],
  })

  const circleId = editor.createShape("ELLIPSE", 470, 120, 180, 180)
  editor.updateNode(circleId, {
    name: "Green circle",
    fills: [solidFill(0.08, 0.72, 0.45)],
    strokes: [solidStroke(0.02, 0.32, 0.2)],
  })

  const triangleId = editor.createShape("POLYGON", 720, 122, 210, 178)
  editor.updateNode(triangleId, {
    name: "Amber triangle",
    cornerRadius: 10,
    fills: [solidFill(1, 0.62, 0.16)],
    strokes: [solidStroke(0.58, 0.28, 0.04)],
  })

  const starId = editor.createShape("STAR", 310, 365, 210, 210)
  editor.updateNode(starId, {
    name: "Purple star",
    fills: [solidFill(0.58, 0.28, 0.92)],
    strokes: [solidStroke(0.26, 0.12, 0.48)],
  })

  editor.pan(80, 80)
  return editor
}

function ToolButton({
  active,
  children,
  label,
  onClick,
}: {
  active?: boolean
  children: ReactNode
  label: string
  onClick: () => void
}) {
  return (
    <Button
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      size="icon-sm"
      type="button"
      variant={active ? "secondary" : "ghost"}
    >
      {children}
    </Button>
  )
}

function EditorToolbar({ editor }: { editor: Editor }) {
  const viewport = useViewportState()
  const zoomPercent = Math.round(viewport.zoom * 100)

  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-border bg-background/95 px-3">
      <div className="flex items-center gap-1">
        <ToolButton
          active={viewport.activeTool === "SELECT"}
          label="Select"
          onClick={() => editor.setTool("SELECT")}
        >
          <MousePointer2 />
        </ToolButton>
        <ToolButton
          active={viewport.activeTool === "HAND"}
          label="Hand"
          onClick={() => editor.setTool("HAND")}
        >
          <Hand />
        </ToolButton>
        <div className="mx-1 h-5 w-px bg-border" />
        <ToolButton
          label="Zoom out"
          onClick={() => editor.applyZoom(120, 400, 300)}
        >
          <ZoomOut />
        </ToolButton>
        <Button
          className="min-w-16 tabular-nums"
          onClick={() => editor.zoomTo100()}
          size="sm"
          type="button"
          variant="ghost"
        >
          {zoomPercent}%
        </Button>
        <ToolButton
          label="Zoom in"
          onClick={() => editor.applyZoom(-120, 400, 300)}
        >
          <ZoomIn />
        </ToolButton>
        <ToolButton label="Fit" onClick={() => editor.zoomToFit()}>
          <Maximize2 />
        </ToolButton>
      </div>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Scan className="size-3.5" />
        <span>{editor.state.documentName}</span>
      </div>
    </header>
  )
}

function EditorCanvas() {
  return (
    <main className="relative min-h-0 flex-1">
      <CanvasRoot showRulers={false}>
        {({ canvasRef, ready, error, isPanning }) => (
          <>
            <canvas
              className="block h-full w-full touch-none bg-muted/40 outline-none"
              data-panning={isPanning ? "true" : "false"}
              data-ready={ready ? "true" : "false"}
              ref={canvasRef}
              tabIndex={0}
            />
            {(!ready || error) && (
              <div className="pointer-events-none absolute inset-0 grid place-items-center">
                <div className="rounded-md border border-border bg-background/95 px-3 py-2 text-sm shadow-sm">
                  {error ? error.message : "Loading canvas"}
                </div>
              </div>
            )}
          </>
        )}
      </CanvasRoot>
    </main>
  )
}

function EditorStatus({ editor }: { editor: Editor }) {
  const selection = useSelectionState()
  const viewport = useViewportState()

  return (
    <footer className="flex h-9 shrink-0 items-center justify-between border-t border-border bg-background/95 px-3 text-xs">
      <span className="text-muted-foreground">
        {selection.selectedCount === 0
          ? "No selection"
          : `${selection.selectedCount} selected`}
      </span>
      <span className="text-muted-foreground tabular-nums">
        {Math.round(viewport.zoom * 100)}% · {editor.state.activeTool}
      </span>
    </footer>
  )
}

function EditorDemo({ editor }: { editor: Editor }) {
  return (
    <div className="flex h-dvh w-dvw flex-col overflow-hidden bg-background text-foreground">
      <EditorToolbar editor={editor} />
      <EditorCanvas />
      <EditorStatus editor={editor} />
    </div>
  )
}

export function App() {
  const editor = useMemo(() => createDemoEditor(), [])

  return (
    <OpenPencilProvider editor={editor}>
      <EditorDemo editor={editor} />
    </OpenPencilProvider>
  )
}

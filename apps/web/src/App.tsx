import { useEffect, useMemo, type ReactNode } from "react"
import {
  Circle,
  Frame,
  Hand,
  Maximize2,
  Minus,
  MousePointer2,
  PanelTop,
  PenTool,
  Scan,
  Square,
  Star,
  Triangle,
  Type,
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
  type Tool,
} from "@workspace/open-pencil-react"
import { Button } from "@workspace/ui/components/button"
import type { Fill, Stroke } from "@open-pencil/core/scene-graph"

declare global {
  interface Window {
    openPencilReactPhase1?: {
      editor: Editor
    }
  }
}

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

  const overlapId = editor.createShape("RECTANGLE", 245, 185, 230, 145)
  editor.updateNode(overlapId, {
    name: "Coral overlap",
    cornerRadius: 16,
    fills: [solidFill(0.96, 0.24, 0.24, 0.88)],
    strokes: [solidStroke(0.52, 0.08, 0.1)],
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

  const frameId = editor.createShape("FRAME", 620, 350, 280, 190)
  editor.updateNode(frameId, {
    name: "Nested frame",
    cornerRadius: 18,
    fills: [solidFill(0.96, 0.98, 1)],
    strokes: [solidStroke(0.16, 0.28, 0.42)],
  })

  const childId = editor.createShape("RECTANGLE", 38, 42, 104, 78, frameId)
  editor.updateNode(childId, {
    name: "Frame child",
    cornerRadius: 12,
    fills: [solidFill(0.18, 0.62, 0.88)],
    strokes: [solidStroke(0.04, 0.24, 0.38)],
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

  function setTool(tool: Tool) {
    editor.setTool(tool)
  }

  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-border bg-background/95 px-3">
      <div className="flex min-w-0 items-center gap-1 overflow-x-auto">
        <ToolButton
          active={viewport.activeTool === "SELECT"}
          label="Select"
          onClick={() => setTool("SELECT")}
        >
          <MousePointer2 />
        </ToolButton>
        <ToolButton
          active={viewport.activeTool === "HAND"}
          label="Hand"
          onClick={() => setTool("HAND")}
        >
          <Hand />
        </ToolButton>
        <div className="mx-1 h-5 w-px bg-border" />
        <ToolButton
          active={viewport.activeTool === "FRAME"}
          label="Frame"
          onClick={() => setTool("FRAME")}
        >
          <Frame />
        </ToolButton>
        <ToolButton
          active={viewport.activeTool === "SECTION"}
          label="Section"
          onClick={() => setTool("SECTION")}
        >
          <PanelTop />
        </ToolButton>
        <ToolButton
          active={viewport.activeTool === "RECTANGLE"}
          label="Rectangle"
          onClick={() => setTool("RECTANGLE")}
        >
          <Square />
        </ToolButton>
        <ToolButton
          active={viewport.activeTool === "ELLIPSE"}
          label="Ellipse"
          onClick={() => setTool("ELLIPSE")}
        >
          <Circle />
        </ToolButton>
        <ToolButton
          active={viewport.activeTool === "LINE"}
          label="Line"
          onClick={() => setTool("LINE")}
        >
          <Minus />
        </ToolButton>
        <ToolButton
          active={viewport.activeTool === "POLYGON"}
          label="Polygon"
          onClick={() => setTool("POLYGON")}
        >
          <Triangle />
        </ToolButton>
        <ToolButton
          active={viewport.activeTool === "STAR"}
          label="Star"
          onClick={() => setTool("STAR")}
        >
          <Star />
        </ToolButton>
        <ToolButton
          active={viewport.activeTool === "TEXT"}
          label="Text"
          onClick={() => setTool("TEXT")}
        >
          <Type />
        </ToolButton>
        <ToolButton
          active={viewport.activeTool === "PEN"}
          label="Pen"
          onClick={() => setTool("PEN")}
        >
          <PenTool />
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
      <div className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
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
        {({ canvasRef, ready, error, isDraggingOver, isPanning }) => (
          <>
            <canvas
              className="block h-full w-full touch-none bg-muted/40 outline-none"
              data-panning={isPanning ? "true" : "false"}
              data-ready={ready ? "true" : "false"}
              data-testid="open-pencil-canvas"
              ref={canvasRef}
              tabIndex={0}
            />
            {isDraggingOver && (
              <div className="pointer-events-none absolute inset-3 rounded-md border border-dashed border-primary/70 bg-primary/10" />
            )}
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
  useEffect(() => {
    function isEditableTarget(target: EventTarget | null) {
      if (!(target instanceof HTMLElement)) {
        return false
      }

      return (
        target.isContentEditable ||
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT"
      )
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (
        isEditableTarget(event.target) ||
        (!event.metaKey && !event.ctrlKey)
      ) {
        return
      }

      const key = event.key.toLowerCase()
      if (key === "z" && event.shiftKey) {
        event.preventDefault()
        editor.redoAction()
      } else if (key === "z") {
        event.preventDefault()
        editor.undoAction()
      } else if (key === "y") {
        event.preventDefault()
        editor.redoAction()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [editor])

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

  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("test")) {
      return undefined
    }

    window.openPencilReactPhase1 = { editor }

    return () => {
      delete window.openPencilReactPhase1
    }
  }, [editor])

  return (
    <OpenPencilProvider editor={editor}>
      <EditorDemo editor={editor} />
    </OpenPencilProvider>
  )
}

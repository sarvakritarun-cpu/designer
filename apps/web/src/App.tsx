import { useEffect, useMemo, useState, type ReactNode } from "react"
import {
  ChevronDown,
  ChevronRight,
  Circle,
  Eye,
  EyeOff,
  FileText,
  Frame,
  Hand,
  Layers,
  Lock,
  Maximize2,
  Minus,
  MousePointer2,
  PanelTop,
  PenTool,
  Plus,
  Scan,
  Square,
  Star,
  Triangle,
  Type,
  Unlock,
  ZoomIn,
  ZoomOut,
} from "lucide-react"

import {
  CanvasRoot,
  OpenPencilProvider,
  createEditor,
  LayerTreeItem,
  LayerTreeRoot,
  PageListRoot,
  ToolbarItem,
  ToolbarRoot,
  MIXED,
  isMixed,
  useAppearance,
  useEditorCommands,
  useEditorShortcuts,
  useFillControls,
  useNodeProps,
  usePanelMessages,
  usePosition,
  useSelectionState,
  useStrokeControls,
  useTypography,
  useViewportState,
  type Editor,
  type EditorToolDef,
  type LayerDragInstruction,
  type LayerNode,
  type Tool,
} from "@workspace/open-pencil-react"
import { Button } from "@workspace/ui/components/button"
import type { Color, Fill, Stroke } from "@open-pencil/core/scene-graph"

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

function colorToHex(color: Color) {
  const toHex = (value: number) =>
    Math.round(Math.max(0, Math.min(1, value)) * 255)
      .toString(16)
      .padStart(2, "0")

  return `#${toHex(color.r)}${toHex(color.g)}${toHex(color.b)}`
}

function hexToColor(value: string): Color | null {
  const match = /^#?([0-9a-f]{6})$/i.exec(value.trim())
  if (!match) {
    return null
  }

  const raw = match[1]
  return {
    a: 1,
    b: Number.parseInt(raw.slice(4, 6), 16) / 255,
    g: Number.parseInt(raw.slice(2, 4), 16) / 255,
    r: Number.parseInt(raw.slice(0, 2), 16) / 255,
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

function toolIcon(tool: EditorToolDef) {
  return TOOL_ICONS[tool.key] ?? <Square />
}

function EditorToolbar({ editor }: { editor: Editor }) {
  const { runCommand } = useEditorCommands()
  const viewport = useViewportState()
  const zoomPercent = Math.round(viewport.zoom * 100)

  return (
    <header className="flex h-12 shrink-0 items-center justify-between border-b border-border bg-background/95 px-3">
      <ToolbarRoot>
        {({ tools }) => (
          <div className="flex min-w-0 items-center gap-1 overflow-x-auto">
            {tools.map((tool, index) => (
              <ToolbarItem key={tool.key} tool={tool.key}>
                {({ actions, active }) => (
                  <>
                    {index === 2 && <div className="mx-1 h-5 w-px bg-border" />}
                    <ToolButton
                      active={active}
                      label={tool.label}
                      onClick={actions.select}
                    >
                      {toolIcon(tool)}
                    </ToolButton>
                  </>
                )}
              </ToolbarItem>
            ))}
            <div className="mx-1 h-5 w-px bg-border" />
            <ToolButton
              label="Zoom out"
              onClick={() => editor.applyZoom(120, 400, 300)}
            >
              <ZoomOut />
            </ToolButton>
            <Button
              className="min-w-16 tabular-nums"
              onClick={() => runCommand("view.zoom100")}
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
            <ToolButton label="Fit" onClick={() => runCommand("view.zoomFit")}>
              <Maximize2 />
            </ToolButton>
          </div>
        )}
      </ToolbarRoot>
      <div className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
        <Scan className="size-3.5" />
        <span>{editor.state.documentName}</span>
      </div>
    </header>
  )
}

function SidebarSection({
  children,
  icon,
  title,
}: {
  children: ReactNode
  icon: ReactNode
  title: string
}) {
  return (
    <section className="flex min-h-0 flex-1 flex-col border-b border-border last:border-b-0">
      <div className="flex h-9 shrink-0 items-center gap-2 border-b border-border px-3 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {icon}
        {title}
      </div>
      {children}
    </section>
  )
}

function PageRow({
  actions,
  currentPageId,
  page,
  pageCount,
}: {
  actions: {
    delete: (pageId: string) => void
    rename: (pageId: string, name: string) => void
    switch: (pageId: string) => Promise<void>
  }
  currentPageId: string
  page: { id: string; name: string }
  pageCount: number
}) {
  const [renaming, setRenaming] = useState(false)
  const [draft, setDraft] = useState(page.name)
  const active = currentPageId === page.id

  function commit() {
    const name = draft.trim()
    if (name && name !== page.name) {
      actions.rename(page.id, name)
    }
    setRenaming(false)
  }

  return (
    <div
      className={`flex h-8 items-center gap-2 rounded px-2 text-sm ${
        active ? "bg-secondary text-secondary-foreground" : "hover:bg-muted"
      }`}
    >
      <button
        className="flex min-w-0 flex-1 items-center gap-2 text-left"
        data-layer-tree-control="true"
        onClick={() => void actions.switch(page.id)}
        onDoubleClick={() => {
          setDraft(page.name)
          setRenaming(true)
        }}
        type="button"
      >
        <FileText className="size-3.5 shrink-0" />
        {renaming ? (
          <input
            autoFocus
            className="h-6 min-w-0 flex-1 rounded border border-border bg-background px-1"
            data-layer-tree-control="true"
            onBlur={commit}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                commit()
              } else if (event.key === "Escape") {
                setRenaming(false)
              }
            }}
            value={draft}
          />
        ) : (
          <span className="truncate">{page.name}</span>
        )}
      </button>
      {pageCount > 1 && !active && (
        <button
          aria-label={`Delete ${page.name}`}
          className="rounded px-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          data-layer-tree-control="true"
          onClick={() => actions.delete(page.id)}
          type="button"
        >
          x
        </button>
      )}
    </div>
  )
}

function PageListPanel() {
  return (
    <PageListRoot>
      {({ actions, currentPageId, isDivider, pages }) => (
        <SidebarSection icon={<FileText className="size-3.5" />} title="Pages">
          <div className="flex min-h-0 flex-col gap-1 overflow-auto p-2">
            {pages.map((page) =>
              isDivider(page) ? (
                <div
                  className="my-1 h-px bg-border"
                  key={page.id}
                  title={page.name}
                />
              ) : (
                <PageRow
                  actions={actions}
                  currentPageId={currentPageId}
                  key={page.id}
                  page={page}
                  pageCount={pages.length}
                />
              )
            )}
          </div>
          <div className="border-t border-border p-2">
            <Button
              className="w-full justify-start gap-2"
              onClick={() => actions.add()}
              size="sm"
              type="button"
              variant="ghost"
            >
              <Plus className="size-3.5" />
              Add page
            </Button>
          </div>
        </SidebarSection>
      )}
    </PageListRoot>
  )
}

function dropIndicatorClass(instruction: LayerDragInstruction | null) {
  if (instruction === "make-child") {
    return "ring-1 ring-primary"
  }
  if (instruction === "reorder-above") {
    return "before:absolute before:left-2 before:right-2 before:top-0 before:h-0.5 before:bg-primary"
  }
  if (instruction === "reorder-below") {
    return "after:absolute after:bottom-0 after:left-2 after:right-2 after:h-0.5 after:bg-primary"
  }
  return ""
}

function LayerRow({ node }: { node: LayerNode }) {
  const [renaming, setRenaming] = useState(false)
  const [draft, setDraft] = useState(node.name)

  function commit(actions: { rename: (name: string) => void }) {
    const name = draft.trim()
    if (name && name !== node.name) {
      actions.rename(name)
    }
    setRenaming(false)
  }

  return (
    <LayerTreeItem node={node}>
      {({
        actions,
        dropInstruction,
        hasChildren,
        isDragging,
        isExpanded,
        isSelected,
        node: item,
        padLeft,
        rowProps,
      }) => (
        <div
          {...rowProps}
          className={`relative flex h-8 items-center gap-1 rounded pr-1 text-sm select-none ${
            isSelected
              ? "bg-secondary text-secondary-foreground"
              : "hover:bg-muted"
          } ${isDragging ? "opacity-45" : ""} ${dropIndicatorClass(
            dropInstruction
          )}`}
          onClick={(event) =>
            actions.select(event.metaKey || event.ctrlKey || event.shiftKey)
          }
          onDoubleClick={() => {
            setDraft(item.name)
            setRenaming(true)
          }}
          style={{ paddingLeft: padLeft }}
        >
          <button
            aria-label={hasChildren ? `Toggle ${item.name}` : undefined}
            className="grid size-5 shrink-0 place-items-center rounded text-muted-foreground hover:bg-background/80"
            data-layer-tree-control="true"
            disabled={!hasChildren}
            onClick={actions.toggleExpand}
            type="button"
          >
            {hasChildren ? (
              isExpanded || dropInstruction === "make-child" ? (
                <ChevronDown className="size-3.5" />
              ) : (
                <ChevronRight className="size-3.5" />
              )
            ) : null}
          </button>
          <span className="w-16 shrink-0 text-[10px] text-muted-foreground uppercase">
            {item.type}
          </span>
          {renaming ? (
            <input
              autoFocus
              className="h-6 min-w-0 flex-1 rounded border border-border bg-background px-1"
              data-layer-tree-control="true"
              onBlur={() => commit(actions)}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  commit(actions)
                } else if (event.key === "Escape") {
                  setRenaming(false)
                }
              }}
              value={draft}
            />
          ) : (
            <span className="min-w-0 flex-1 truncate">{item.name}</span>
          )}
          <button
            aria-label={
              item.visible ? `Hide ${item.name}` : `Show ${item.name}`
            }
            className="grid size-6 shrink-0 place-items-center rounded text-muted-foreground hover:bg-background/80"
            data-layer-tree-control="true"
            onClick={actions.toggleVisibility}
            type="button"
          >
            {item.visible ? (
              <Eye className="size-3.5" />
            ) : (
              <EyeOff className="size-3.5" />
            )}
          </button>
          <button
            aria-label={
              item.locked ? `Unlock ${item.name}` : `Lock ${item.name}`
            }
            className="grid size-6 shrink-0 place-items-center rounded text-muted-foreground hover:bg-background/80"
            data-layer-tree-control="true"
            onClick={actions.toggleLock}
            type="button"
          >
            {item.locked ? (
              <Lock className="size-3.5" />
            ) : (
              <Unlock className="size-3.5" />
            )}
          </button>
        </div>
      )}
    </LayerTreeItem>
  )
}

function LayerTreePanel() {
  return (
    <LayerTreeRoot>
      {({ flatItems }) => (
        <SidebarSection icon={<Layers className="size-3.5" />} title="Layers">
          <div className="min-h-0 flex-1 overflow-auto p-2">
            {flatItems.length === 0 ? (
              <div className="px-2 py-6 text-center text-xs text-muted-foreground">
                No layers on this page
              </div>
            ) : (
              <div className="space-y-0.5">
                {flatItems.map((node) => (
                  <LayerRow key={node.id} node={node} />
                ))}
              </div>
            )}
          </div>
        </SidebarSection>
      )}
    </LayerTreeRoot>
  )
}

function EditorSidebar() {
  return (
    <aside className="hidden w-80 shrink-0 flex-col border-r border-border bg-background/95 md:flex">
      <PageListPanel />
      <LayerTreePanel />
    </aside>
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

function InspectorSection({
  children,
  title,
}: {
  children: ReactNode
  title: string
}) {
  return (
    <section className="border-b border-border p-3">
      <h2 className="mb-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {title}
      </h2>
      {children}
    </section>
  )
}

function InspectorNumberField({
  label,
  min,
  onCommit,
  step = 1,
  value,
}: {
  label: string
  min?: number
  onCommit: (value: number) => void
  step?: number
  value: number | typeof MIXED
}) {
  const [draft, setDraft] = useState(isMixed(value) ? "" : String(value))

  useEffect(() => {
    setDraft(isMixed(value) ? "" : String(Math.round(value * 100) / 100))
  }, [value])

  function commit() {
    const next = Number(draft)
    if (Number.isFinite(next)) {
      onCommit(next)
    }
  }

  return (
    <label className="grid grid-cols-[3rem_1fr] items-center gap-2 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <input
        className="h-8 rounded border border-border bg-background px-2 tabular-nums"
        min={min}
        onBlur={commit}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            commit()
          }
        }}
        placeholder="Mixed"
        step={step}
        type="number"
        value={draft}
      />
    </label>
  )
}

function InspectorColorField({
  label,
  onCommit,
  value,
}: {
  label: string
  onCommit: (value: Color) => void
  value: Color | null | typeof MIXED
}) {
  const [draft, setDraft] = useState(
    value && value !== MIXED ? colorToHex(value) : "#000000"
  )

  useEffect(() => {
    if (value && value !== MIXED) {
      setDraft(colorToHex(value))
    }
  }, [value])

  function commit(nextValue: string) {
    const color = hexToColor(nextValue)
    if (color) {
      onCommit(color)
    }
  }

  return (
    <label className="grid grid-cols-[3rem_1fr] items-center gap-2 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <input
        className="h-8 w-full rounded border border-border bg-background p-1"
        onBlur={() => commit(draft)}
        onChange={(event) => {
          setDraft(event.target.value)
          commit(event.target.value)
        }}
        type="color"
        value={draft}
      />
    </label>
  )
}

function ToggleButton({
  active,
  children,
  onClick,
}: {
  active: boolean
  children: ReactNode
  onClick: () => void
}) {
  return (
    <Button
      aria-pressed={active}
      className="h-8 flex-1"
      onClick={onClick}
      size="sm"
      type="button"
      variant={active ? "secondary" : "ghost"}
    >
      {children}
    </Button>
  )
}

function EditorInspector() {
  const panelMessages = usePanelMessages()
  const selection = useNodeProps()
  const position = usePosition()
  const appearance = useAppearance()
  const fills = useFillControls()
  const strokes = useStrokeControls()
  const typography = useTypography()
  const firstFill = fills.firstFill
  const firstStroke = strokes.firstStroke
  const solidFillColor =
    firstFill && firstFill !== MIXED && firstFill.type === "SOLID"
      ? firstFill.color
      : firstFill === MIXED
        ? MIXED
        : null
  const strokeColor =
    firstStroke && firstStroke !== MIXED
      ? firstStroke.color
      : firstStroke === MIXED
        ? MIXED
        : null

  return (
    <aside className="hidden w-80 shrink-0 overflow-auto border-l border-border bg-background/95 lg:block">
      <div className="border-b border-border p-3">
        <h1 className="text-sm font-semibold">{panelMessages.inspector}</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          {!selection.active
            ? panelMessages.noSelection
            : selection.isMulti
              ? `${selection.ids.length} selected`
              : selection.node?.name}
        </p>
      </div>

      {!selection.active ? (
        <div className="p-6 text-center text-xs text-muted-foreground">
          Select a layer to edit its properties.
        </div>
      ) : (
        <>
          <InspectorSection title={panelMessages.position}>
            <div className="grid grid-cols-2 gap-2">
              <InspectorNumberField
                label={panelMessages.x}
                onCommit={(value) => position.updateProp("x", value)}
                value={position.x}
              />
              <InspectorNumberField
                label={panelMessages.y}
                onCommit={(value) => position.updateProp("y", value)}
                value={position.y}
              />
              <InspectorNumberField
                label={panelMessages.width}
                min={1}
                onCommit={(value) => position.updateProp("width", value)}
                value={position.width}
              />
              <InspectorNumberField
                label={panelMessages.height}
                min={1}
                onCommit={(value) => position.updateProp("height", value)}
                value={position.height}
              />
              <InspectorNumberField
                label="Rot"
                onCommit={(value) => position.updateProp("rotation", value)}
                value={position.rotation}
              />
            </div>
          </InspectorSection>

          <InspectorSection title={panelMessages.appearance}>
            <div className="space-y-2">
              <InspectorNumberField
                label="%"
                min={0}
                onCommit={(value) => appearance.updateOpacity(value)}
                value={appearance.opacityPercent}
              />
              {appearance.canEditCornerRadius && (
                <InspectorNumberField
                  label="R"
                  min={0}
                  onCommit={(value) =>
                    appearance.updateCornerProp("cornerRadius", value)
                  }
                  value={appearance.cornerRadius}
                />
              )}
              <Button
                className="w-full justify-start"
                onClick={appearance.toggleVisibility}
                size="sm"
                type="button"
                variant="ghost"
              >
                {appearance.visibilityState === "hidden" ? (
                  <EyeOff className="mr-2 size-3.5" />
                ) : (
                  <Eye className="mr-2 size-3.5" />
                )}
                {appearance.visibilityState === "hidden"
                  ? panelMessages.hidden
                  : panelMessages.visible}
              </Button>
            </div>
          </InspectorSection>

          <InspectorSection title={panelMessages.fill}>
            <div className="space-y-2">
              <InspectorColorField
                label={panelMessages.color}
                onCommit={(color) => fills.setSolidColor(0, color)}
                value={solidFillColor}
              />
              {firstFill && firstFill !== MIXED && (
                <Button
                  className="w-full justify-start"
                  onClick={() => fills.setFillVisible(0, !firstFill.visible)}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  {firstFill.visible ? "Hide fill" : "Show fill"}
                </Button>
              )}
            </div>
          </InspectorSection>

          <InspectorSection title={panelMessages.stroke}>
            <div className="space-y-2">
              <InspectorColorField
                label={panelMessages.color}
                onCommit={(color) => strokes.setStrokeColor(0, color)}
                value={strokeColor}
              />
              <InspectorNumberField
                label={panelMessages.strokeWeight}
                min={0}
                onCommit={(value) => strokes.setStrokeWeight(0, value)}
                value={
                  firstStroke && firstStroke !== MIXED
                    ? firstStroke.weight
                    : MIXED
                }
              />
              {firstStroke && firstStroke !== MIXED && (
                <Button
                  className="w-full justify-start"
                  onClick={() =>
                    strokes.setStrokeVisible(0, !firstStroke.visible)
                  }
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  {firstStroke.visible ? "Hide stroke" : "Show stroke"}
                </Button>
              )}
            </div>
          </InspectorSection>

          {typography.active && (
            <InspectorSection title={panelMessages.typography}>
              <div className="space-y-2">
                <InspectorNumberField
                  label={panelMessages.fontSize}
                  min={1}
                  onCommit={(value) =>
                    typography.updateProp("fontSize", value, "Update font size")
                  }
                  value={typography.fontSize}
                />
                <InspectorNumberField
                  label={panelMessages.fontWeight}
                  min={100}
                  onCommit={(value) => typography.setWeight(value)}
                  step={100}
                  value={typography.fontWeight}
                />
                <div className="flex gap-1">
                  <ToggleButton
                    active={typography.activeFormatting.bold === true}
                    onClick={typography.toggleBold}
                  >
                    B
                  </ToggleButton>
                  <ToggleButton
                    active={typography.activeFormatting.italic === true}
                    onClick={typography.toggleItalic}
                  >
                    I
                  </ToggleButton>
                  <ToggleButton
                    active={typography.activeFormatting.underline === true}
                    onClick={() => typography.toggleDecoration("UNDERLINE")}
                  >
                    U
                  </ToggleButton>
                </div>
              </div>
            </InspectorSection>
          )}
        </>
      )}
    </aside>
  )
}

function EditorDemo({ editor }: { editor: Editor }) {
  useEditorShortcuts()

  return (
    <div className="flex h-dvh w-dvw flex-col overflow-hidden bg-background text-foreground">
      <EditorToolbar editor={editor} />
      <div className="flex min-h-0 flex-1">
        <EditorSidebar />
        <EditorCanvas />
        <EditorInspector />
      </div>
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

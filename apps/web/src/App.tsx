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
  AppearanceControlsRoot,
  ColorInputRoot,
  FillPickerRoot,
  MIXED,
  PositionControlsRoot,
  PropertyListRoot,
  ScrubInputDisplay,
  ScrubInputField,
  ScrubInputRoot,
  TypographyControlsRoot,
  ColorVariableBindingRoot,
  ExportRoot,
  ExportSettingItem,
  NumberVariableBindingRoot,
  FontPickerRoot,
  GradientEditorBar,
  GradientEditorRoot,
  GradientEditorStop,
  VariableValueCell,
  VariablesRoot,
  useEditorCommands,
  useEditorShortcuts,
  usePanelMessages,
  useSelectionState,
  useViewportState,
  type Editor,
  type EditorToolDef,
  type LayerDragInstruction,
  type LayerNode,
  type Tool,
} from "@workspace/open-pencil-react"
import { Button } from "@workspace/ui/components/button"
import type { Color, Fill, Stroke } from "@open-pencil/core/scene-graph"
import { AgentBridgeProvider } from "@/agent/AgentBridgeProvider"
import { AgentConnectionStatus } from "@/agent/AgentConnectionStatus"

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

const DEMO_FONT_FAMILIES = [
  "Inter",
  "Avenir Next",
  "Helvetica Neue",
  "Georgia",
  "IBM Plex Sans",
  "JetBrains Mono",
]

function cssColor(color: Color) {
  return `rgba(${Math.round(color.r * 255)}, ${Math.round(
    color.g * 255
  )}, ${Math.round(color.b * 255)}, ${color.a})`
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

  const textId = editor.createShape("TEXT", 118, 620, 360, 84)
  editor.updateNode(textId, {
    name: "Headline text",
    fontFamily: "Inter",
    fontSize: 32,
    fontWeight: 700,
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
    <header className="flex items-center justify-between gap-3 rounded-2xl border border-border/70 bg-background/90 px-3 py-2 shadow-xl backdrop-blur">
      <ToolbarRoot>
        {({ tools }) => (
          <div className="flex min-w-0 items-center gap-1">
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
      <div className="hidden items-center gap-2 rounded-md border border-transparent bg-background/60 px-2 py-1 text-xs text-muted-foreground sm:flex">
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
    <main className="absolute inset-0">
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
      <AgentConnectionStatus />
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
  value: number | symbol
}) {
  return (
    <ScrubInputRoot
      min={min}
      onCommit={(nextValue) => onCommit(nextValue)}
      step={step}
      value={value}
    >
      {() => (
        <label className="grid grid-cols-[3rem_1fr] items-center gap-2 text-xs">
          <span className="text-muted-foreground">{label}</span>
          <div className="h-8 rounded border border-border bg-background px-2 tabular-nums">
            <ScrubInputDisplay
              aria-label={label}
              className="flex h-full cursor-ew-resize items-center"
              role="button"
              tabIndex={0}
            >
              {({ isMixed: mixed, placeholder, value: displayValue }) =>
                mixed ? placeholder : displayValue
              }
            </ScrubInputDisplay>
            <ScrubInputField
              aria-label={label}
              className="h-full w-full bg-transparent outline-none"
              min={min}
              step={step}
            />
          </div>
        </label>
      )}
    </ScrubInputRoot>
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

function EditorVariablesPanel() {
  return (
    <InspectorSection title="Variables">
      <VariablesRoot>
        {({
          actions,
          activeCollection,
          activeModes,
          collections,
          rows,
          searchTerm,
          setSearchTerm,
        }) => (
          <div className="space-y-3">
            <div className="flex gap-1">
              <Button
                className="flex-1"
                onClick={actions.addCollection}
                size="sm"
                type="button"
                variant="ghost"
              >
                Collection
              </Button>
              <Button
                className="flex-1"
                disabled={!activeCollection}
                onClick={() => actions.addVariable("COLOR")}
                size="sm"
                type="button"
                variant="ghost"
              >
                Color
              </Button>
              <Button
                className="flex-1"
                disabled={!activeCollection}
                onClick={() => actions.addVariable("FLOAT")}
                size="sm"
                type="button"
                variant="ghost"
              >
                Number
              </Button>
            </div>

            {collections.length > 0 && (
              <select
                className="h-8 w-full rounded border border-border bg-background px-2 text-xs"
                onChange={(event) =>
                  actions.setActiveCollection(event.target.value)
                }
                value={activeCollection?.id ?? ""}
              >
                {collections.map((collection) => (
                  <option key={collection.id} value={collection.id}>
                    {collection.name}
                  </option>
                ))}
              </select>
            )}

            {activeCollection && (
              <input
                className="h-8 w-full rounded border border-border bg-background px-2 text-xs"
                defaultValue={activeCollection.name}
                onBlur={(event) =>
                  actions.renameCollection(
                    activeCollection.id,
                    event.target.value
                  )
                }
              />
            )}

            {activeCollection && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground uppercase">
                  <span>Modes</span>
                  <button onClick={actions.addMode} type="button">
                    Add
                  </button>
                </div>
                {activeModes.map((mode) => (
                  <input
                    className="h-7 w-full rounded border border-border bg-background px-2 text-xs"
                    defaultValue={mode.name}
                    key={mode.modeId}
                    onBlur={(event) =>
                      actions.renameMode(mode.modeId, event.target.value)
                    }
                  />
                ))}
              </div>
            )}

            <input
              className="h-8 w-full rounded border border-border bg-background px-2 text-xs"
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search variables"
              value={searchTerm}
            />

            <div className="space-y-2">
              {rows.length === 0 ? (
                <div className="rounded border border-dashed border-border p-3 text-center text-xs text-muted-foreground">
                  {collections.length === 0
                    ? "Add a collection to start."
                    : "No variables."}
                </div>
              ) : (
                rows.map((row) => (
                  <div
                    className="rounded border border-border p-2"
                    key={row.id}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        className="h-7 min-w-0 flex-1 rounded border border-border bg-background px-2 text-xs"
                        defaultValue={row.variable.name}
                        onBlur={(event) =>
                          actions.renameVariable(
                            row.variable.id,
                            event.target.value
                          )
                        }
                      />
                      <span className="text-[10px] text-muted-foreground">
                        {row.variable.type}
                      </span>
                      <button
                        className="text-xs text-muted-foreground hover:text-destructive"
                        onClick={() => actions.removeVariable(row.variable.id)}
                        type="button"
                      >
                        x
                      </button>
                    </div>
                    <div className="mt-2 space-y-1">
                      {activeModes.map((mode) => (
                        <VariableValueCell
                          key={`${row.variable.id}:${mode.modeId}`}
                          modeId={mode.modeId}
                          variableId={row.variable.id}
                        >
                          {({ actions: cellActions, formattedValue }) => (
                            <label className="grid grid-cols-[4rem_1fr] items-center gap-2 text-xs">
                              <span className="truncate text-muted-foreground">
                                {mode.name}
                              </span>
                              <input
                                className="h-7 rounded border border-border bg-background px-2 font-mono"
                                defaultValue={formattedValue}
                                onBlur={(event) =>
                                  cellActions.updateFromRaw(event.target.value)
                                }
                              />
                            </label>
                          )}
                        </VariableValueCell>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2 border-t border-border pt-2">
              <ColorVariableBindingRoot path="fills/0/color">
                {({
                  actions: bindingActions,
                  bindingState,
                  createAndBindColor,
                  variables: colorVariables,
                  boundVariable,
                }) => (
                  <div className="space-y-1">
                    <div className="text-xs text-muted-foreground">
                      Fill color: {bindingState}
                    </div>
                    <select
                      className="h-8 w-full rounded border border-border bg-background px-2 text-xs"
                      onChange={(event) => {
                        if (event.target.value) {
                          bindingActions.bind(event.target.value)
                        }
                      }}
                      value={boundVariable?.id ?? ""}
                    >
                      <option value="">Unbound</option>
                      {colorVariables.map((variable) => (
                        <option key={variable.id} value={variable.id}>
                          {variable.name}
                        </option>
                      ))}
                    </select>
                    <div className="flex gap-1">
                      <Button
                        className="flex-1"
                        onClick={() =>
                          createAndBindColor("New color", {
                            a: 1,
                            b: 0,
                            g: 0,
                            r: 0,
                          })
                        }
                        size="sm"
                        type="button"
                        variant="ghost"
                      >
                        Create
                      </Button>
                      <Button
                        className="flex-1"
                        onClick={bindingActions.unbind}
                        size="sm"
                        type="button"
                        variant="ghost"
                      >
                        Unbind
                      </Button>
                    </div>
                  </div>
                )}
              </ColorVariableBindingRoot>

              <NumberVariableBindingRoot path="width">
                {({
                  actions: bindingActions,
                  bindingState,
                  createAndBindNumber,
                  variables: numberVariables,
                  boundVariable,
                }) => (
                  <div className="space-y-1">
                    <div className="text-xs text-muted-foreground">
                      Width: {bindingState}
                    </div>
                    <select
                      className="h-8 w-full rounded border border-border bg-background px-2 text-xs"
                      onChange={(event) => {
                        if (event.target.value) {
                          bindingActions.bind(event.target.value)
                        }
                      }}
                      value={boundVariable?.id ?? ""}
                    >
                      <option value="">Unbound</option>
                      {numberVariables.map((variable) => (
                        <option key={variable.id} value={variable.id}>
                          {variable.name}
                        </option>
                      ))}
                    </select>
                    <div className="flex gap-1">
                      <Button
                        className="flex-1"
                        onClick={() => createAndBindNumber("New number", 100)}
                        size="sm"
                        type="button"
                        variant="ghost"
                      >
                        Create
                      </Button>
                      <Button
                        className="flex-1"
                        onClick={bindingActions.unbind}
                        size="sm"
                        type="button"
                        variant="ghost"
                      >
                        Unbind
                      </Button>
                    </div>
                  </div>
                )}
              </NumberVariableBindingRoot>
            </div>
          </div>
        )}
      </VariablesRoot>
    </InspectorSection>
  )
}

function EditorExportPanel() {
  return (
    <InspectorSection title="Export">
      <ExportRoot>
        {({ activeName, activeSettings, addSetting, formats, mixed }) => (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="min-w-0 truncate text-muted-foreground">
                {activeName}
              </span>
              <Button
                onClick={addSetting}
                size="sm"
                type="button"
                variant="ghost"
              >
                Add
              </Button>
            </div>

            {mixed && (
              <div className="rounded border border-dashed border-border p-2 text-xs text-muted-foreground">
                Mixed export settings
              </div>
            )}

            {activeSettings.length === 0 ? (
              <div className="rounded border border-dashed border-border p-3 text-center text-xs text-muted-foreground">
                No export settings.
              </div>
            ) : (
              <div className="space-y-2">
                {activeSettings.map((setting, index) => (
                  <ExportSettingItem index={index} key={index}>
                    {({ actions, supportsScale }) => (
                      <div className="grid grid-cols-[1fr_4.5rem_auto] items-center gap-2 rounded border border-border p-2">
                        <select
                          className="h-8 rounded border border-border bg-background px-2 text-xs uppercase"
                          onChange={(event) =>
                            actions.updateFormat(
                              event.target.value as typeof setting.format
                            )
                          }
                          value={setting.format}
                        >
                          {formats.map((format) => (
                            <option key={format} value={format}>
                              {format}
                            </option>
                          ))}
                        </select>
                        <input
                          className="h-8 rounded border border-border bg-background px-2 text-xs tabular-nums"
                          disabled={!supportsScale}
                          min={0.01}
                          onBlur={(event) =>
                            actions.updateScale(Number(event.target.value))
                          }
                          step={0.25}
                          type="number"
                          defaultValue={setting.scale}
                        />
                        <button
                          className="rounded px-1 text-xs text-muted-foreground hover:text-destructive"
                          onClick={actions.remove}
                          type="button"
                        >
                          x
                        </button>
                      </div>
                    )}
                  </ExportSettingItem>
                ))}
              </div>
            )}
          </div>
        )}
      </ExportRoot>
    </InspectorSection>
  )
}

function EditorInspector() {
  const panelMessages = usePanelMessages()
  const selection = useSelectionState()
  const { getCommand, runCommand } = useEditorCommands()
  const duplicateCommand = getCommand("selection.duplicate")
  const deleteCommand = getCommand("selection.delete")
  const frontCommand = getCommand("selection.bringToFront")
  const backCommand = getCommand("selection.sendToBack")
  const undoCommand = getCommand("edit.undo")
  const redoCommand = getCommand("edit.redo")

  return (
    <aside className="fixed top-20 right-4 z-20 flex h-[calc(100vh-6rem)] w-80 flex-col overflow-hidden rounded-2xl border border-border/80 bg-background/95 shadow-xl">
      <div className="border-b border-border p-3">
        <h1 className="text-sm font-semibold">{panelMessages.inspector}</h1>
        <p className="mt-1 text-xs text-muted-foreground">
          {selection.selectedCount === 0
            ? panelMessages.noSelection
            : `${selection.selectedCount} selected`}
        </p>
        <div className="mt-2 grid grid-cols-3 gap-1 text-[11px]">
          <Button
            disabled={!undoCommand.enabled}
            onClick={() => runCommand("edit.undo")}
            size="xs"
            type="button"
            variant="outline"
          >
            Undo
          </Button>
          <Button
            disabled={!redoCommand.enabled}
            onClick={() => runCommand("edit.redo")}
            size="xs"
            type="button"
            variant="outline"
          >
            Redo
          </Button>
          <Button
            disabled={!duplicateCommand.enabled}
            onClick={() => runCommand("selection.duplicate")}
            size="xs"
            type="button"
            variant="outline"
          >
            Duplicate
          </Button>
          <Button
            disabled={!deleteCommand.enabled}
            onClick={() => runCommand("selection.delete")}
            size="xs"
            type="button"
            variant="outline"
          >
            Delete
          </Button>
          <Button
            disabled={!frontCommand.enabled}
            onClick={() => runCommand("selection.bringToFront")}
            size="xs"
            type="button"
            variant="outline"
          >
            Front
          </Button>
          <Button
            disabled={!backCommand.enabled}
            onClick={() => runCommand("selection.sendToBack")}
            size="xs"
            type="button"
            variant="outline"
          >
            Back
          </Button>
        </div>
      </div>

      {selection.selectedCount === 0 ? (
        <div className="flex-1 overflow-auto p-6 text-center text-xs text-muted-foreground">
          Select a layer to edit its properties.
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-auto">
          <PositionControlsRoot>
            {({ actions, hValue, rotationValue, wValue, xValue, yValue }) => (
              <InspectorSection title={panelMessages.position}>
                <div className="grid grid-cols-2 gap-2">
                  <InspectorNumberField
                    label={panelMessages.x}
                    onCommit={(value) => actions.updateProp("x", value)}
                    value={xValue}
                  />
                  <InspectorNumberField
                    label={panelMessages.y}
                    onCommit={(value) => actions.updateProp("y", value)}
                    value={yValue}
                  />
                  <InspectorNumberField
                    label={panelMessages.width}
                    min={1}
                    onCommit={(value) => actions.updateProp("width", value)}
                    value={wValue}
                  />
                  <InspectorNumberField
                    label={panelMessages.height}
                    min={1}
                    onCommit={(value) => actions.updateProp("height", value)}
                    value={hValue}
                  />
                  <InspectorNumberField
                    label="Rot"
                    onCommit={(value) => actions.updateProp("rotation", value)}
                    value={rotationValue}
                  />
                </div>
              </InspectorSection>
            )}
          </PositionControlsRoot>

          <AppearanceControlsRoot>
            {({
              actions,
              cornerRadiusValue,
              hasCornerRadius,
              opacityPercent,
              visibilityState,
            }) => (
              <InspectorSection title={panelMessages.appearance}>
                <div className="space-y-2">
                  <InspectorNumberField
                    label="%"
                    min={0}
                    onCommit={(value) => actions.updateOpacity(value)}
                    value={opacityPercent}
                  />
                  {hasCornerRadius && (
                    <InspectorNumberField
                      label="R"
                      min={0}
                      onCommit={(value) =>
                        actions.updateCornerProp("cornerRadius", value)
                      }
                      value={cornerRadiusValue}
                    />
                  )}
                  <Button
                    className="w-full justify-start"
                    onClick={actions.toggleVisibility}
                    size="sm"
                    type="button"
                    variant="ghost"
                  >
                    {visibilityState === "hidden" ? (
                      <EyeOff className="mr-2 size-3.5" />
                    ) : (
                      <Eye className="mr-2 size-3.5" />
                    )}
                    {visibilityState === "hidden"
                      ? panelMessages.hidden
                      : panelMessages.visible}
                  </Button>
                </div>
              </InspectorSection>
            )}
          </AppearanceControlsRoot>

          <PropertyListRoot propKey="fills">
            {({ actions, isMixed: mixed, items }) => {
              const firstFill = items[0] as Fill | undefined
              const solidColor =
                firstFill?.type === "SOLID" ? firstFill.color : null

              return (
                <InspectorSection title={panelMessages.fill}>
                  <div className="space-y-2">
                    {mixed ? (
                      <div className="text-xs text-muted-foreground">Mixed</div>
                    ) : firstFill ? (
                      <FillPickerRoot
                        fill={firstFill}
                        onUpdate={(fill) => actions.update(0, fill)}
                      >
                        {({ actions: fillActions, category, swatchBg }) => (
                          <div className="space-y-2">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="w-12 text-muted-foreground">
                                {panelMessages.color}
                              </span>
                              <span
                                className="size-8 rounded border border-border"
                                style={{ background: swatchBg }}
                              />
                              {solidColor && (
                                <ColorInputRoot
                                  color={solidColor}
                                  onUpdate={(color) =>
                                    actions.patch(0, {
                                      color,
                                      type: "SOLID",
                                      visible: true,
                                    } as Partial<Fill>)
                                  }
                                >
                                  {({ actions: colorActions, hex }) => (
                                    <input
                                      className="h-8 flex-1 rounded border border-border bg-background p-1"
                                      onChange={(event) =>
                                        colorActions.updateFromHex(
                                          event.target.value
                                        )
                                      }
                                      type="color"
                                      value={
                                        hex.startsWith("#") ? hex : `#${hex}`
                                      }
                                    />
                                  )}
                                </ColorInputRoot>
                              )}
                            </div>
                            <div className="flex gap-1">
                              <Button
                                className="flex-1"
                                onClick={fillActions.toSolid}
                                size="sm"
                                type="button"
                                variant={
                                  category === "solid" ? "secondary" : "ghost"
                                }
                              >
                                Solid
                              </Button>
                              <Button
                                className="flex-1"
                                onClick={fillActions.toGradient}
                                size="sm"
                                type="button"
                                variant={
                                  category === "gradient"
                                    ? "secondary"
                                    : "ghost"
                                }
                              >
                                Gradient
                              </Button>
                            </div>
                            {category === "gradient" && (
                              <GradientEditorRoot
                                fill={firstFill}
                                onUpdate={(fill) => actions.update(0, fill)}
                              >
                                {({
                                  actions: gradientActions,
                                  activeStopIndex,
                                  stops,
                                  subtype,
                                  subtypes,
                                }) => (
                                  <div className="space-y-2 rounded border border-border p-2">
                                    <div className="flex gap-2">
                                      <select
                                        className="h-8 min-w-0 flex-1 rounded border border-border bg-background px-2 text-xs"
                                        onChange={(event) =>
                                          gradientActions.setSubtype(
                                            event.target.value as typeof subtype
                                          )
                                        }
                                        value={subtype}
                                      >
                                        {subtypes.map((option) => (
                                          <option
                                            key={option.value}
                                            value={option.value}
                                          >
                                            {option.label}
                                          </option>
                                        ))}
                                      </select>
                                      <Button
                                        onClick={gradientActions.addStop}
                                        size="sm"
                                        type="button"
                                        variant="ghost"
                                      >
                                        Stop
                                      </Button>
                                    </div>
                                    <GradientEditorBar className="relative h-8 rounded border border-border">
                                      {({ actions: barActions }) => (
                                        <>
                                          {stops.map((stop, index) => (
                                            <button
                                              aria-label={`Gradient stop ${
                                                index + 1
                                              }`}
                                              className={`absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border ${
                                                activeStopIndex === index
                                                  ? "border-foreground"
                                                  : "border-background"
                                              } shadow`}
                                              key={index}
                                              onClick={() =>
                                                gradientActions.selectStop(
                                                  index
                                                )
                                              }
                                              onPointerDown={(event) =>
                                                barActions.stopPointerDown(
                                                  index,
                                                  event
                                                )
                                              }
                                              style={{
                                                backgroundColor: cssColor(
                                                  stop.color
                                                ),
                                                left: `${stop.position * 100}%`,
                                              }}
                                              type="button"
                                            />
                                          ))}
                                        </>
                                      )}
                                    </GradientEditorBar>
                                    <GradientEditorStop index={activeStopIndex}>
                                      {({
                                        actions: stopActions,
                                        canRemove,
                                        stop,
                                      }) =>
                                        stop ? (
                                          <div className="grid grid-cols-[2rem_1fr_1fr_auto] items-center gap-2">
                                            <ColorInputRoot
                                              color={stop.color}
                                              onUpdate={
                                                gradientActions.updateActiveColor
                                              }
                                            >
                                              {({
                                                actions: colorActions,
                                                hex,
                                              }) => (
                                                <input
                                                  className="h-8 rounded border border-border bg-background p-1"
                                                  onChange={(event) =>
                                                    colorActions.updateFromHex(
                                                      event.target.value
                                                    )
                                                  }
                                                  type="color"
                                                  value={
                                                    hex.startsWith("#")
                                                      ? hex
                                                      : `#${hex}`
                                                  }
                                                />
                                              )}
                                            </ColorInputRoot>
                                            <input
                                              className="h-8 rounded border border-border bg-background px-2 text-xs"
                                              defaultValue={Math.round(
                                                stop.position * 100
                                              )}
                                              key={`position-${activeStopIndex}-${stop.position}`}
                                              max={100}
                                              min={0}
                                              onBlur={(event) =>
                                                stopActions.updatePosition(
                                                  Number(event.target.value)
                                                )
                                              }
                                              type="number"
                                            />
                                            <input
                                              className="h-8 rounded border border-border bg-background px-2 text-xs"
                                              defaultValue={Math.round(
                                                stop.color.a * 100
                                              )}
                                              key={`opacity-${activeStopIndex}-${stop.color.a}`}
                                              max={100}
                                              min={0}
                                              onBlur={(event) =>
                                                stopActions.updateOpacity(
                                                  Number(event.target.value)
                                                )
                                              }
                                              type="number"
                                            />
                                            <button
                                              className="text-xs text-muted-foreground hover:text-destructive disabled:opacity-40"
                                              disabled={!canRemove}
                                              onClick={stopActions.remove}
                                              type="button"
                                            >
                                              x
                                            </button>
                                          </div>
                                        ) : null
                                      }
                                    </GradientEditorStop>
                                  </div>
                                )}
                              </GradientEditorRoot>
                            )}
                            <Button
                              className="w-full justify-start"
                              onClick={() => actions.toggleVisibility(0)}
                              size="sm"
                              type="button"
                              variant="ghost"
                            >
                              {firstFill.visible ? "Hide fill" : "Show fill"}
                            </Button>
                          </div>
                        )}
                      </FillPickerRoot>
                    ) : (
                      <Button
                        className="w-full justify-start"
                        onClick={() => actions.add(solidFill(0, 0, 0))}
                        size="sm"
                        type="button"
                        variant="ghost"
                      >
                        {panelMessages.addFill}
                      </Button>
                    )}
                  </div>
                </InspectorSection>
              )
            }}
          </PropertyListRoot>

          <PropertyListRoot propKey="strokes">
            {({ actions, isMixed: mixed, items }) => {
              const firstStroke = items[0] as Stroke | undefined

              return (
                <InspectorSection title={panelMessages.stroke}>
                  <div className="space-y-2">
                    {mixed ? (
                      <div className="text-xs text-muted-foreground">Mixed</div>
                    ) : firstStroke ? (
                      <>
                        <ColorInputRoot
                          color={firstStroke.color}
                          onUpdate={(color) =>
                            actions.patch(0, {
                              color,
                              visible: true,
                            } as Partial<Stroke>)
                          }
                        >
                          {({ actions: colorActions, hex }) => (
                            <label className="grid grid-cols-[3rem_1fr] items-center gap-2 text-xs">
                              <span className="text-muted-foreground">
                                {panelMessages.color}
                              </span>
                              <input
                                className="h-8 w-full rounded border border-border bg-background p-1"
                                onChange={(event) =>
                                  colorActions.updateFromHex(event.target.value)
                                }
                                type="color"
                                value={hex.startsWith("#") ? hex : `#${hex}`}
                              />
                            </label>
                          )}
                        </ColorInputRoot>
                        <InspectorNumberField
                          label={panelMessages.strokeWeight}
                          min={0}
                          onCommit={(value) =>
                            actions.patch(0, {
                              weight: value,
                            } as Partial<Stroke>)
                          }
                          value={firstStroke.weight}
                        />
                        <Button
                          className="w-full justify-start"
                          onClick={() => actions.toggleVisibility(0)}
                          size="sm"
                          type="button"
                          variant="ghost"
                        >
                          {firstStroke.visible ? "Hide stroke" : "Show stroke"}
                        </Button>
                      </>
                    ) : (
                      <Button
                        className="w-full justify-start"
                        onClick={() => actions.add(solidStroke(0, 0, 0))}
                        size="sm"
                        type="button"
                        variant="ghost"
                      >
                        {panelMessages.addStroke}
                      </Button>
                    )}
                  </div>
                </InspectorSection>
              )
            }}
          </PropertyListRoot>
          <TypographyControlsRoot>
            {({
              actions,
              active,
              activeFormatting,
              fontFamily,
              fontSize,
              fontWeight,
            }) => {
              const familyValue =
                typeof fontFamily === "string" ? fontFamily : ""

              return active ? (
                <InspectorSection title={panelMessages.typography}>
                  <div className="space-y-2">
                    <FontPickerRoot
                      listFamilies={() => Promise.resolve(DEMO_FONT_FAMILIES)}
                      onSelect={actions.setFamily}
                      value={familyValue}
                    >
                      {({
                        actions: fontActions,
                        filtered,
                        loading,
                        open,
                        searchTerm,
                        value,
                      }) => (
                        <div className="space-y-1">
                          <button
                            className="flex h-8 w-full items-center justify-between rounded border border-border bg-background px-2 text-left text-xs"
                            onClick={fontActions.toggle}
                            type="button"
                          >
                            <span className="truncate">
                              {fontFamily === MIXED
                                ? "Mixed"
                                : value || "Choose font"}
                            </span>
                            <ChevronDown className="size-3" />
                          </button>
                          {open && (
                            <div className="space-y-1 rounded border border-border p-1">
                              <input
                                className="h-8 w-full rounded border border-border bg-background px-2 text-xs"
                                onChange={(event) =>
                                  fontActions.setSearchTerm(event.target.value)
                                }
                                placeholder="Search fonts"
                                value={searchTerm}
                              />
                              <div className="max-h-40 overflow-auto">
                                {loading ? (
                                  <div className="p-2 text-xs text-muted-foreground">
                                    Loading fonts...
                                  </div>
                                ) : filtered.length ? (
                                  filtered.map((option) => (
                                    <button
                                      className="block h-8 w-full truncate rounded px-2 text-left text-xs hover:bg-muted"
                                      key={option.family}
                                      onClick={() =>
                                        fontActions.select(option.family)
                                      }
                                      style={{
                                        fontFamily: `'${option.family}', sans-serif`,
                                      }}
                                      type="button"
                                    >
                                      {option.family}
                                    </button>
                                  ))
                                ) : (
                                  <div className="p-2 text-xs text-muted-foreground">
                                    No fonts found
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </FontPickerRoot>
                    <InspectorNumberField
                      label={panelMessages.fontSize}
                      min={1}
                      onCommit={(value) =>
                        actions.updateProp(
                          "fontSize",
                          value,
                          "Update font size"
                        )
                      }
                      value={fontSize}
                    />
                    <InspectorNumberField
                      label={panelMessages.fontWeight}
                      min={100}
                      onCommit={(value) => actions.setWeight(value)}
                      step={100}
                      value={fontWeight}
                    />
                    <div className="flex gap-1">
                      <ToggleButton
                        active={activeFormatting.bold === true}
                        onClick={actions.toggleBold}
                      >
                        B
                      </ToggleButton>
                      <ToggleButton
                        active={activeFormatting.italic === true}
                        onClick={actions.toggleItalic}
                      >
                        I
                      </ToggleButton>
                      <ToggleButton
                        active={activeFormatting.underline === true}
                        onClick={() => actions.toggleDecoration("UNDERLINE")}
                      >
                        U
                      </ToggleButton>
                    </div>
                  </div>
                </InspectorSection>
              ) : null
            }}
          </TypographyControlsRoot>
          <EditorExportPanel />
          <EditorVariablesPanel />
        </div>
      )}
    </aside>
  )
}

function EditorDemo({ editor }: { editor: Editor }) {
  useEditorShortcuts()

  return (
    <div className="relative h-dvh w-dvw overflow-hidden bg-background text-foreground">
      <div className="pointer-events-none absolute inset-x-0 top-4 z-20 px-3">
        <div className="pointer-events-auto mx-auto flex w-fit">
          <EditorToolbar editor={editor} />
        </div>
      </div>
      <EditorCanvas />
      <EditorInspector />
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
      <AgentBridgeProvider editor={editor}>
        <EditorDemo editor={editor} />
      </AgentBridgeProvider>
    </OpenPencilProvider>
  )
}

import { useEffect, useMemo, useState, type ReactNode } from "react"
import {
  BringToFront,
  ChevronDown,
  Circle,
  Copy,
  Eye,
  EyeOff,
  FileDown,
  Frame,
  Hand,
  Maximize2,
  Minus,
  MousePointer2,
  PanelTop,
  PenTool,
  Plus,
  Redo2,
  SendToBack,
  Sparkles,
  Square,
  Star,
  Trash2,
  Triangle,
  Type,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react"

import {
  AppearanceControlsRoot,
  CanvasRoot,
  ColorInputRoot,
  ColorVariableBindingRoot,
  ExportRoot,
  ExportSettingItem,
  FillPickerRoot,
  FontPickerRoot,
  GradientEditorBar,
  GradientEditorRoot,
  GradientEditorStop,
  MIXED,
  NumberVariableBindingRoot,
  OpenPencilProvider,
  PositionControlsRoot,
  PropertyListRoot,
  ScrubInputDisplay,
  ScrubInputField,
  ScrubInputRoot,
  ToolbarItem,
  ToolbarRoot,
  TypographyControlsRoot,
  VariableValueCell,
  VariablesRoot,
  createEditor,
  useEditorCommands,
  useEditorShortcuts,
  usePanelMessages,
  useSelectionState,
  useViewportState,
  type Editor,
  type EditorToolDef,
  type Tool,
} from "@workspace/open-pencil-react"
import { Button } from "@workspace/ui/components/button"
import { Tooltip } from "@workspace/ui/components/tooltip"
import { cn } from "@workspace/ui/lib/utils"
import type { Color, Fill, Stroke } from "@open-pencil/core/scene-graph"
import { AgentBridgeProvider } from "@/agent/AgentBridgeProvider"

declare global {
  interface Window {
    openPencilReactPhase1?: {
      editor: Editor
    }
  }
}

const AI_ASSISTANT_DOCK_ENABLED =
  import.meta.env.VITE_AI_ASSISTANT_DOCK_ENABLED === "true"

const DEMO_FONT_FAMILIES = [
  "Inter",
  "Avenir Next",
  "Helvetica Neue",
  "Georgia",
  "IBM Plex Sans",
  "JetBrains Mono",
]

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

  editor.pan(320, 80)
  return editor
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
    <Tooltip content={label}>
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
    </Tooltip>
  )
}

function ToolbarExportMenu() {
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

function EditorToolbar({ editor }: { editor: Editor }) {
  const { runCommand } = useEditorCommands()
  const viewport = useViewportState()
  const zoomPercent = Math.round(viewport.zoom * 100)

  return (
    <header className="relative flex items-center justify-between gap-2 rounded-full border border-border/70 bg-background/82 px-2 py-1.5 shadow-lg shadow-black/5 backdrop-blur-xl">
      <ToolbarRoot>
        {({ tools }) => (
          <div className="flex min-w-0 items-center gap-1">
            {tools.map((tool, index) => (
              <ToolbarItem key={tool.key} tool={tool.key}>
                {({ actions, active }) => (
                  <>
                    {index === 2 && (
                      <div className="mx-1 h-5 w-px bg-border/80" />
                    )}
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
            <div className="mx-1 h-5 w-px bg-border/80" />
            <ToolButton
              label="Zoom out"
              onClick={() => editor.applyZoom(120, 400, 300)}
            >
              <ZoomOut />
            </ToolButton>
            <Button
              className="h-7 min-w-14 rounded-full px-2 text-xs tabular-nums"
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
            <ToolbarExportMenu />
          </div>
        )}
      </ToolbarRoot>
    </header>
  )
}

function EditorCanvas() {
  return (
    <main className="absolute inset-0">
      <CanvasRoot showRulers={false}>
        {({ canvasRef, ready, error, isDraggingOver, isPanning }) => (
          <>
            <canvas
              className="block h-full w-full touch-none bg-muted/35 outline-none"
              data-panning={isPanning ? "true" : "false"}
              data-ready={ready ? "true" : "false"}
              data-testid="open-pencil-canvas"
              ref={canvasRef}
              tabIndex={0}
            />
            {isDraggingOver && (
              <div className="pointer-events-none absolute inset-3 rounded-xl border border-dashed border-primary/70 bg-primary/10" />
            )}
            {(!ready || error) && (
              <div className="pointer-events-none absolute inset-0 grid place-items-center">
                <div className="rounded-xl border border-border bg-background/95 px-3 py-2 text-sm shadow-sm">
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

function InspectorIconButton({
  children,
  destructive,
  disabled,
  label,
  onClick,
}: {
  children: ReactNode
  destructive?: boolean
  disabled?: boolean
  label: string
  onClick: () => void
}) {
  return (
    <Tooltip content={label}>
      <Button
        aria-label={label}
        className={cn(
          destructive && "text-destructive hover:bg-destructive/10"
        )}
        disabled={disabled}
        onClick={onClick}
        size="icon-xs"
        type="button"
        variant="ghost"
      >
        {children}
      </Button>
    </Tooltip>
  )
}

function InspectorDisclosure({
  children,
  className,
  defaultOpen = false,
  summary,
  testId,
  title,
}: {
  children: ReactNode
  className?: string
  defaultOpen?: boolean
  summary?: ReactNode
  testId?: string
  title: string
}) {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <section
      className={cn("border-t border-border/70 first:border-t-0", className)}
      data-testid={testId}
    >
      <button
        aria-expanded={open}
        className="flex min-h-11 w-full items-center gap-2 px-4 py-2 text-left"
        onClick={() => setOpen((value) => !value)}
        type="button"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
            {title}
          </span>
          {summary && <span className="mt-1 block">{summary}</span>}
        </span>
        <ChevronDown
          className={cn(
            "size-3.5 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180"
          )}
        />
      </button>
      {open && <div className="px-4 pb-4">{children}</div>}
    </section>
  )
}

function InspectorNumberField({
  className,
  label,
  min,
  onCommit,
  step = 1,
  value,
}: {
  className?: string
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
        <label
          className={cn(
            "flex h-8 min-w-0 items-center gap-1 rounded-lg border border-border/70 bg-background/80 px-2 text-xs",
            className
          )}
        >
          <span className="w-7 shrink-0 text-muted-foreground">{label}</span>
          <div className="min-w-0 flex-1 tabular-nums">
            <ScrubInputDisplay
              aria-label={label}
              className="flex h-full cursor-ew-resize items-center truncate"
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

function ColorSwatchInput({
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
        <label className="relative grid size-7 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-lg border border-border/80 bg-background">
          <span
            aria-hidden="true"
            className="size-5 rounded-md"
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
      className="h-8 flex-1 rounded-lg"
      onClick={onClick}
      size="sm"
      type="button"
      variant={active ? "secondary" : "ghost"}
    >
      {children}
    </Button>
  )
}

function formatCategory(category: string) {
  return category.charAt(0).toUpperCase() + category.slice(1)
}

function TransformSection() {
  const panelMessages = usePanelMessages()

  return (
    <PositionControlsRoot>
      {({ actions, hValue, rotationValue, wValue, xValue, yValue }) => (
        <InspectorDisclosure
          defaultOpen
          testId="inspector-transform"
          title="Transform"
        >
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
              className="col-span-2"
              label="Rot"
              onCommit={(value) => actions.updateProp("rotation", value)}
              value={rotationValue}
            />
          </div>
        </InspectorDisclosure>
      )}
    </PositionControlsRoot>
  )
}

function AppearanceSection({
  actions,
  cornerRadiusValue,
  hasCornerRadius,
  opacityPercent,
}: {
  actions: {
    updateCornerProp: (
      key: "cornerRadius",
      value: number,
      label?: string
    ) => void
    updateOpacity: (percent: number, label?: string) => void
  }
  cornerRadiusValue: number | symbol
  hasCornerRadius: boolean
  opacityPercent: number | symbol
}) {
  return (
    <InspectorDisclosure
      defaultOpen
      testId="inspector-appearance"
      title="Style"
    >
      <div className="grid grid-cols-2 gap-2">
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
      </div>
    </InspectorDisclosure>
  )
}

function FillSection() {
  const panelMessages = usePanelMessages()

  return (
    <PropertyListRoot propKey="fills">
      {({ actions, isMixed: mixed, items }) => {
        const firstFill = items[0] as Fill | undefined
        const solidColor = firstFill?.type === "SOLID" ? firstFill.color : null

        if (mixed) {
          return (
            <InspectorDisclosure
              summary={
                <span className="text-xs text-muted-foreground">Mixed</span>
              }
              testId="inspector-fill"
              title={panelMessages.fill}
            >
              <div className="rounded-xl border border-dashed border-border p-3 text-xs text-muted-foreground">
                Mixed fill values.
              </div>
            </InspectorDisclosure>
          )
        }

        if (!firstFill) {
          return (
            <InspectorDisclosure
              testId="inspector-fill"
              title={panelMessages.fill}
            >
              <Button
                className="w-full justify-start gap-2"
                onClick={() => actions.add(solidFill(0, 0, 0))}
                size="sm"
                type="button"
                variant="ghost"
              >
                <Plus className="size-3.5" />
                {panelMessages.addFill}
              </Button>
            </InspectorDisclosure>
          )
        }

        return (
          <FillPickerRoot
            fill={firstFill}
            onUpdate={(fill) => actions.update(0, fill)}
          >
            {({ actions: fillActions, category, swatchBg }) => (
              <InspectorDisclosure
                summary={
                  <span className="flex items-center gap-2 text-xs text-foreground">
                    <span
                      className="size-4 rounded-md border border-border/80"
                      style={{ background: swatchBg }}
                    />
                    <span>{formatCategory(category)}</span>
                  </span>
                }
                testId="inspector-fill"
                title={panelMessages.fill}
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    {solidColor ? (
                      <ColorSwatchInput
                        color={solidColor}
                        label="Fill color"
                        onUpdate={(color) =>
                          actions.patch(0, {
                            color,
                            type: "SOLID",
                            visible: true,
                          } as Partial<Fill>)
                        }
                      />
                    ) : (
                      <span
                        className="size-7 shrink-0 rounded-lg border border-border/80"
                        style={{ background: swatchBg }}
                      />
                    )}
                    <div className="min-w-0 flex-1 text-xs">
                      <div className="font-medium">{panelMessages.color}</div>
                      <div className="text-muted-foreground">
                        {formatCategory(category)}
                      </div>
                    </div>
                    <InspectorIconButton
                      label={firstFill.visible ? "Hide fill" : "Show fill"}
                      onClick={() => actions.toggleVisibility(0)}
                    >
                      {firstFill.visible ? <Eye /> : <EyeOff />}
                    </InspectorIconButton>
                  </div>

                  <div className="flex rounded-xl bg-muted p-1">
                    <ToggleButton
                      active={category === "solid"}
                      onClick={fillActions.toSolid}
                    >
                      Solid
                    </ToggleButton>
                    <ToggleButton
                      active={category === "gradient"}
                      onClick={fillActions.toGradient}
                    >
                      Gradient
                    </ToggleButton>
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
                        <div className="space-y-3 rounded-xl border border-border/80 bg-background/70 p-3">
                          <div className="flex gap-2">
                            <select
                              className="h-8 min-w-0 flex-1 rounded-lg border border-border bg-background px-2 text-xs"
                              onChange={(event) =>
                                gradientActions.setSubtype(
                                  event.target.value as typeof subtype
                                )
                              }
                              value={subtype}
                            >
                              {subtypes.map((option) => (
                                <option key={option.value} value={option.value}>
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
                          <GradientEditorBar className="relative h-8 rounded-lg border border-border">
                            {({ actions: barActions }) => (
                              <>
                                {stops.map((stop, index) => (
                                  <button
                                    aria-label={`Gradient stop ${index + 1}`}
                                    className={cn(
                                      "absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border shadow",
                                      activeStopIndex === index
                                        ? "border-foreground"
                                        : "border-background"
                                    )}
                                    key={index}
                                    onClick={() =>
                                      gradientActions.selectStop(index)
                                    }
                                    onPointerDown={(event) =>
                                      barActions.stopPointerDown(index, event)
                                    }
                                    style={{
                                      backgroundColor: cssColor(stop.color),
                                      left: `${stop.position * 100}%`,
                                    }}
                                    type="button"
                                  />
                                ))}
                              </>
                            )}
                          </GradientEditorBar>
                          <GradientEditorStop index={activeStopIndex}>
                            {({ actions: stopActions, canRemove, stop }) =>
                              stop ? (
                                <div className="grid grid-cols-[2rem_1fr_1fr_auto] items-center gap-2">
                                  <ColorSwatchInput
                                    color={stop.color}
                                    label="Gradient stop color"
                                    onUpdate={gradientActions.updateActiveColor}
                                  />
                                  <input
                                    className="h-8 rounded-lg border border-border bg-background px-2 text-xs"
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
                                    className="h-8 rounded-lg border border-border bg-background px-2 text-xs"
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
                                  <InspectorIconButton
                                    destructive
                                    disabled={!canRemove}
                                    label="Remove gradient stop"
                                    onClick={stopActions.remove}
                                  >
                                    <X />
                                  </InspectorIconButton>
                                </div>
                              ) : null
                            }
                          </GradientEditorStop>
                        </div>
                      )}
                    </GradientEditorRoot>
                  )}
                </div>
              </InspectorDisclosure>
            )}
          </FillPickerRoot>
        )
      }}
    </PropertyListRoot>
  )
}

function StrokeSection() {
  const panelMessages = usePanelMessages()

  return (
    <PropertyListRoot propKey="strokes">
      {({ actions, isMixed: mixed, items }) => {
        const firstStroke = items[0] as Stroke | undefined

        if (mixed) {
          return (
            <InspectorDisclosure
              summary={
                <span className="text-xs text-muted-foreground">Mixed</span>
              }
              testId="inspector-stroke"
              title={panelMessages.stroke}
            >
              <div className="rounded-xl border border-dashed border-border p-3 text-xs text-muted-foreground">
                Mixed stroke values.
              </div>
            </InspectorDisclosure>
          )
        }

        if (!firstStroke) {
          return (
            <InspectorDisclosure
              testId="inspector-stroke"
              title={panelMessages.stroke}
            >
              <Button
                className="w-full justify-start gap-2"
                onClick={() => actions.add(solidStroke(0, 0, 0))}
                size="sm"
                type="button"
                variant="ghost"
              >
                <Plus className="size-3.5" />
                {panelMessages.addStroke}
              </Button>
            </InspectorDisclosure>
          )
        }

        return (
          <InspectorDisclosure
            summary={
              <span className="flex items-center gap-2 text-xs text-foreground">
                <span
                  className="size-4 rounded-md border border-border/80"
                  style={{ backgroundColor: cssColor(firstStroke.color) }}
                />
                <span>{firstStroke.weight}px</span>
              </span>
            }
            testId="inspector-stroke"
            title={panelMessages.stroke}
          >
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <ColorSwatchInput
                  color={firstStroke.color}
                  label="Stroke color"
                  onUpdate={(color) =>
                    actions.patch(0, {
                      color,
                      visible: true,
                    } as Partial<Stroke>)
                  }
                />
                <div className="min-w-0 flex-1 text-xs">
                  <div className="font-medium">{panelMessages.color}</div>
                  <div className="text-muted-foreground">
                    {firstStroke.visible ? "Visible" : "Hidden"}
                  </div>
                </div>
                <InspectorIconButton
                  label={firstStroke.visible ? "Hide stroke" : "Show stroke"}
                  onClick={() => actions.toggleVisibility(0)}
                >
                  {firstStroke.visible ? <Eye /> : <EyeOff />}
                </InspectorIconButton>
              </div>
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
            </div>
          </InspectorDisclosure>
        )
      }}
    </PropertyListRoot>
  )
}

function TypographySection() {
  const panelMessages = usePanelMessages()

  return (
    <TypographyControlsRoot>
      {({
        actions,
        active,
        activeFormatting,
        fontFamily,
        fontSize,
        fontWeight,
      }) => {
        const familyValue = typeof fontFamily === "string" ? fontFamily : ""

        return active ? (
          <InspectorDisclosure
            testId="inspector-typography"
            title={panelMessages.typography}
          >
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
                      className="flex h-8 w-full items-center justify-between rounded-lg border border-border bg-background px-2 text-left text-xs"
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
                      <div className="space-y-1 rounded-xl border border-border p-1">
                        <input
                          className="h-8 w-full rounded-lg border border-border bg-background px-2 text-xs"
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
                                className="block h-8 w-full truncate rounded-lg px-2 text-left text-xs hover:bg-muted"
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
                  actions.updateProp("fontSize", value, "Update font size")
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
              <div className="flex gap-1 rounded-xl bg-muted p-1">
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
          </InspectorDisclosure>
        ) : null
      }}
    </TypographyControlsRoot>
  )
}

function EditorExportPanel({ compact = false }: { compact?: boolean }) {
  return (
    <div className={cn(!compact && "contents")}>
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
              <div className="rounded-xl border border-dashed border-border p-2 text-xs text-muted-foreground">
                Mixed export settings
              </div>
            )}

            {activeSettings.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-3 text-center text-xs text-muted-foreground">
                No export settings.
              </div>
            ) : (
              <div className="space-y-2">
                {activeSettings.map((setting, index) => (
                  <ExportSettingItem index={index} key={index}>
                    {({ actions, supportsScale }) => (
                      <div className="grid grid-cols-[1fr_4.5rem_auto] items-center gap-2 rounded-xl border border-border p-2">
                        <select
                          className="h-8 rounded-lg border border-border bg-background px-2 text-xs uppercase"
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
                          className="h-8 rounded-lg border border-border bg-background px-2 text-xs tabular-nums"
                          defaultValue={setting.scale}
                          disabled={!supportsScale}
                          min={0.01}
                          onBlur={(event) =>
                            actions.updateScale(Number(event.target.value))
                          }
                          step={0.25}
                          type="number"
                        />
                        <InspectorIconButton
                          destructive
                          label="Remove export setting"
                          onClick={actions.remove}
                        >
                          <X />
                        </InspectorIconButton>
                      </div>
                    )}
                  </ExportSettingItem>
                ))}
              </div>
            )}
          </div>
        )}
      </ExportRoot>
    </div>
  )
}

function ExportSection() {
  return (
    <InspectorDisclosure testId="inspector-export" title="Export">
      <EditorExportPanel />
    </InspectorDisclosure>
  )
}

function EditorVariablesPanel() {
  return (
    <InspectorDisclosure testId="inspector-variables" title="Variables">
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
                className="h-8 w-full rounded-lg border border-border bg-background px-2 text-xs"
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
                className="h-8 w-full rounded-lg border border-border bg-background px-2 text-xs"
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
                    className="h-7 w-full rounded-lg border border-border bg-background px-2 text-xs"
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
              className="h-8 w-full rounded-lg border border-border bg-background px-2 text-xs"
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search variables"
              value={searchTerm}
            />

            <div className="space-y-2">
              {rows.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-3 text-center text-xs text-muted-foreground">
                  {collections.length === 0
                    ? "Add a collection to start."
                    : "No variables."}
                </div>
              ) : (
                rows.map((row) => (
                  <div
                    className="rounded-xl border border-border p-2"
                    key={row.id}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        className="h-7 min-w-0 flex-1 rounded-lg border border-border bg-background px-2 text-xs"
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
                      <InspectorIconButton
                        destructive
                        label="Remove variable"
                        onClick={() => actions.removeVariable(row.variable.id)}
                      >
                        <X />
                      </InspectorIconButton>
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
                                className="h-7 rounded-lg border border-border bg-background px-2 font-mono"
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
                      className="h-8 w-full rounded-lg border border-border bg-background px-2 text-xs"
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
                      className="h-8 w-full rounded-lg border border-border bg-background px-2 text-xs"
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
    </InspectorDisclosure>
  )
}

function EditorInspector() {
  const selection = useSelectionState()
  const { getCommand, runCommand } = useEditorCommands()
  const duplicateCommand = getCommand("selection.duplicate")
  const deleteCommand = getCommand("selection.delete")
  const frontCommand = getCommand("selection.bringToFront")
  const backCommand = getCommand("selection.sendToBack")
  const undoCommand = getCommand("edit.undo")
  const redoCommand = getCommand("edit.redo")

  if (selection.selectedCount === 0) {
    return null
  }

  const selectedLabel =
    selection.selectedCount === 1
      ? (selection.selectedNode?.name ?? selection.selectedNodeType ?? "Object")
      : `${selection.selectedCount} selected`
  const selectedMeta =
    selection.selectedCount === 1
      ? (selection.selectedNodeType ?? "Selection")
      : "Selection"

  return (
    <AppearanceControlsRoot>
      {({
        actions: appearanceActions,
        cornerRadiusValue,
        hasCornerRadius,
        opacityPercent,
        visibilityState,
      }) => (
        <aside
          className="fixed top-20 left-4 z-20 flex max-h-[calc(100vh-6rem)] w-[19.5rem] flex-col overflow-hidden rounded-3xl border border-border/70 bg-background/86 shadow-xl shadow-black/8 backdrop-blur-xl"
          data-testid="editor-inspector"
        >
          <div className="border-b border-border/70 p-4">
            <div className="flex items-start gap-3">
              <button
                aria-label={
                  visibilityState === "hidden"
                    ? "Show selection"
                    : "Hide selection"
                }
                className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border border-border/70 bg-background/80 text-muted-foreground hover:bg-muted hover:text-foreground"
                onClick={appearanceActions.toggleVisibility}
                type="button"
              >
                {visibilityState === "hidden" ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
              <div className="min-w-0 flex-1">
                <h1 className="truncate text-sm font-semibold">
                  {selectedLabel}
                </h1>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {selectedMeta}
                </p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-1">
              <InspectorIconButton
                disabled={!undoCommand.enabled}
                label="Undo"
                onClick={() => runCommand("edit.undo")}
              >
                <Undo2 />
              </InspectorIconButton>
              <InspectorIconButton
                disabled={!redoCommand.enabled}
                label="Redo"
                onClick={() => runCommand("edit.redo")}
              >
                <Redo2 />
              </InspectorIconButton>
              <div className="mx-1 h-5 w-px bg-border" />
              <InspectorIconButton
                disabled={!duplicateCommand.enabled}
                label="Duplicate"
                onClick={() => runCommand("selection.duplicate")}
              >
                <Copy />
              </InspectorIconButton>
              <InspectorIconButton
                disabled={!frontCommand.enabled}
                label="Bring to front"
                onClick={() => runCommand("selection.bringToFront")}
              >
                <BringToFront />
              </InspectorIconButton>
              <InspectorIconButton
                disabled={!backCommand.enabled}
                label="Send to back"
                onClick={() => runCommand("selection.sendToBack")}
              >
                <SendToBack />
              </InspectorIconButton>
              <InspectorIconButton
                destructive
                disabled={!deleteCommand.enabled}
                label="Delete"
                onClick={() => runCommand("selection.delete")}
              >
                <Trash2 />
              </InspectorIconButton>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-auto">
            <TransformSection />
            <AppearanceSection
              actions={appearanceActions}
              cornerRadiusValue={cornerRadiusValue}
              hasCornerRadius={hasCornerRadius}
              opacityPercent={opacityPercent}
            />
            <FillSection />
            <StrokeSection />
            <TypographySection />
            <ExportSection />
            <EditorVariablesPanel />
          </div>
        </aside>
      )}
    </AppearanceControlsRoot>
  )
}

function AIAssistantDock() {
  if (!AI_ASSISTANT_DOCK_ENABLED) {
    return null
  }

  return (
    <aside
      aria-label="AI assistant"
      className="fixed top-20 right-4 z-20 flex h-[calc(100vh-6rem)] w-88 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-3xl border border-border/70 bg-background/86 shadow-xl shadow-black/8 backdrop-blur-xl"
    >
      <div className="flex items-center gap-2 border-b border-border/70 p-4 text-sm font-semibold">
        <Sparkles className="size-4 text-primary" />
        AI
      </div>
      <div className="min-h-0 flex-1" />
    </aside>
  )
}

function EditorDemo({ editor }: { editor: Editor }) {
  useEditorShortcuts()

  return (
    <div className="relative h-dvh w-dvw overflow-hidden bg-background text-foreground">
      <div className="pointer-events-none absolute inset-x-0 top-4 z-30 px-3">
        <div className="pointer-events-auto mx-auto flex w-fit">
          <EditorToolbar editor={editor} />
        </div>
      </div>
      <EditorCanvas />
      <EditorInspector />
      <AIAssistantDock />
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

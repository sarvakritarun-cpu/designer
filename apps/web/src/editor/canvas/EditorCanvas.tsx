import { useEffect, useRef } from "react"
import { CanvasRoot } from "@workspace/open-pencil-react"
import {
  CircleAlert,
  CircleCheck,
  LocateFixed,
  Sparkles,
  X,
} from "lucide-react"

import { useAIGeneration } from "../ai/AIGenerationContext"
import {
  AI_GENERATION_STAGE_LABELS,
  type AIGenerationState,
} from "../ai/generation-state"

export function CanvasSkeleton() {
  return (
    <div
      aria-label="Preparing canvas"
      aria-live="polite"
      className="pointer-events-none absolute inset-0 grid place-items-center bg-editor-canvas"
      role="status"
    >
      <div className="flex h-[min(360px,52vh)] w-[min(520px,68vw)] animate-pulse flex-col gap-5 rounded-editor-panel border border-editor-border bg-editor-panel/70 p-6 shadow-editor-panel">
        <div className="h-3 w-28 rounded-full bg-editor-text-muted/18" />
        <div className="grid flex-1 grid-cols-[1fr_0.68fr] gap-5">
          <div className="rounded-editor-section bg-editor-text-muted/10" />
          <div className="flex flex-col gap-3">
            <div className="h-3 w-3/4 rounded-full bg-editor-text-muted/16" />
            <div className="h-3 w-1/2 rounded-full bg-editor-text-muted/12" />
            <div className="mt-2 flex-1 rounded-editor-section bg-editor-text-muted/9" />
          </div>
        </div>
        <div className="h-2 w-40 rounded-full bg-editor-text-muted/14" />
      </div>
      <span className="sr-only">Preparing canvas</span>
    </div>
  )
}

function GenerationGhost({ fading }: { fading: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-10 grid place-items-center transition-[opacity,transform] duration-200 ease-out ${
        fading ? "scale-[0.99] opacity-0" : "scale-100 opacity-100"
      }`}
      data-testid="ai-generation-ghost"
    >
      <div className="relative aspect-square w-[min(54vh,56vw,520px)] min-w-64 overflow-hidden rounded-sm border border-editor-border/80 bg-editor-panel/92 shadow-editor-popover backdrop-blur-sm">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_75%_20%,color-mix(in_srgb,var(--agent-create)_12%,transparent),transparent_38%)]" />
        <div className="absolute inset-[9%] flex flex-col">
          <div className="h-2.5 w-20 animate-pulse rounded-full bg-editor-text-muted/16" />
          <div className="mt-[12%] h-4 w-3/5 animate-pulse rounded-full bg-editor-text-muted/22" />
          <div className="mt-2 h-2.5 w-2/5 animate-pulse rounded-full bg-editor-text-muted/13" />
          <div className="mt-[9%] grid min-h-0 flex-1 grid-cols-[1.2fr_0.8fr] gap-[6%]">
            <div className="animate-pulse rounded-editor-section bg-editor-text-muted/10" />
            <div className="flex flex-col justify-between py-1">
              <div className="space-y-2">
                <div className="h-2.5 w-full animate-pulse rounded-full bg-editor-text-muted/15" />
                <div className="h-2.5 w-4/5 animate-pulse rounded-full bg-editor-text-muted/11" />
              </div>
              <div className="h-8 w-3/4 animate-pulse rounded-full bg-agent-create/14" />
            </div>
          </div>
          <div className="mt-[8%] h-2 w-28 animate-pulse rounded-full bg-editor-text-muted/12" />
        </div>
      </div>
    </div>
  )
}

export function AIGenerationOverlay({
  onDismiss,
  onJumpToDesign,
  state,
}: {
  onDismiss: () => void
  onJumpToDesign: () => void
  state: AIGenerationState
}) {
  if (state.status === "idle") return null

  const statusPresentation =
    state.status === "complete"
      ? { icon: CircleCheck, label: "Design ready" }
      : state.status === "failed"
        ? { icon: CircleAlert, label: "Couldn’t finish the design" }
        : state.status === "cancelled"
          ? { icon: X, label: "Generation stopped" }
          : {
              icon: Sparkles,
              label: AI_GENERATION_STAGE_LABELS[state.stage],
            }
  const StatusIcon = statusPresentation.icon
  const canJump = state.hasCanvasMutation && !state.followEnabled

  return (
    <>
      {state.showGhost ? <GenerationGhost fading={state.ghostFading} /> : null}
      <div className="pointer-events-none absolute inset-x-0 top-20 z-20 flex justify-center px-4">
        <div
          aria-live="polite"
          className={`pointer-events-auto flex min-h-9 items-center gap-2 rounded-full border bg-editor-panel/94 px-3 py-1.5 text-ui-control shadow-editor-panel backdrop-blur-xl transition-colors ${
            state.status === "failed"
              ? "border-destructive/25 text-destructive"
              : "border-editor-border text-editor-text"
          }`}
          role="status"
          title={state.errorMessage ?? undefined}
        >
          <StatusIcon
            className={`size-3.5 shrink-0 ${
              state.status === "running"
                ? "animate-pulse text-agent-create"
                : ""
            }`}
          />
          <span>{statusPresentation.label}</span>
          {canJump ? (
            <button
              className="ml-1 flex items-center gap-1 rounded-full border border-editor-border bg-editor-control px-2 py-0.5 text-ui-meta text-editor-text transition-colors hover:bg-editor-control-hover focus-visible:ring-2 focus-visible:ring-editor-focus focus-visible:outline-none"
              onClick={onJumpToDesign}
              type="button"
            >
              <LocateFixed className="size-3" />
              Jump to design
            </button>
          ) : null}
          {state.status === "failed" ? (
            <button
              aria-label="Dismiss generation error"
              className="ml-1 grid size-5 place-items-center rounded-full text-editor-text-muted hover:bg-editor-control-hover hover:text-editor-text focus-visible:ring-2 focus-visible:ring-editor-focus focus-visible:outline-none"
              onClick={onDismiss}
              type="button"
            >
              <X className="size-3" />
            </button>
          ) : null}
        </div>
      </div>
    </>
  )
}

function CanvasGenerationExperience({ isPanning }: { isPanning: boolean }) {
  const { dismiss, jumpToDesign, markCanvasNavigation, state } =
    useAIGeneration()
  const wasPanningRef = useRef(false)

  useEffect(() => {
    if (isPanning && !wasPanningRef.current) markCanvasNavigation()
    wasPanningRef.current = isPanning
  }, [isPanning, markCanvasNavigation])

  return (
    <AIGenerationOverlay
      onDismiss={dismiss}
      onJumpToDesign={jumpToDesign}
      state={state}
    />
  )
}

export function EditorCanvas() {
  const { markCanvasNavigation } = useAIGeneration()

  return (
    <main className="absolute inset-0" onWheelCapture={markCanvasNavigation}>
      <CanvasRoot showRulers={false}>
        {({ canvasRef, ready, error, isDraggingOver, isPanning }) => (
          <>
            <canvas
              className="block h-full w-full touch-none bg-editor-canvas outline-none focus-visible:ring-2 focus-visible:ring-editor-focus focus-visible:ring-inset"
              data-panning={isPanning ? "true" : "false"}
              data-ready={ready ? "true" : "false"}
              data-testid="open-pencil-canvas"
              ref={canvasRef}
              tabIndex={0}
            />
            {isDraggingOver && (
              <div className="pointer-events-none absolute inset-3 rounded-xl border border-dashed border-primary/70 bg-primary/10" />
            )}
            {!ready && !error && <CanvasSkeleton />}
            {error && (
              <div className="pointer-events-none absolute inset-0 grid place-items-center">
                <div className="rounded-editor-section border border-editor-border bg-editor-panel/96 px-3 py-2 text-ui-title text-editor-text shadow-editor-popover">
                  {error.message}
                </div>
              </div>
            )}
            <CanvasGenerationExperience isPanning={isPanning} />
          </>
        )}
      </CanvasRoot>
    </main>
  )
}

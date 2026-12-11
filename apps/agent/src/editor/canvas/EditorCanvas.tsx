import { useEffect, useRef } from "react"
import { CanvasRoot } from "@workspace/open-pencil-react"
import { CircleAlert, LocateFixed, X } from "lucide-react"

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
      className="pointer-events-none absolute inset-0 grid place-items-center bg-background"
      role="status"
    >
      <div className="flex h-[min(360px,52vh)] w-[min(520px,68vw)] animate-pulse flex-col gap-5 rounded-xl border border-border bg-panel/70 p-6 shadow-md">
        <div className="h-3 w-28 rounded-full bg-muted-foreground/18" />
        <div className="grid flex-1 grid-cols-[1fr_0.68fr] gap-5">
          <div className="rounded-lg bg-muted-foreground/10" />
          <div className="flex flex-col gap-3">
            <div className="h-3 w-3/4 rounded-full bg-muted-foreground/16" />
            <div className="h-3 w-1/2 rounded-full bg-muted-foreground/12" />
            <div className="mt-2 flex-1 rounded-lg bg-muted-foreground/9" />
          </div>
        </div>
        <div className="h-2 w-40 rounded-full bg-muted-foreground/14" />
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
      <div
        className="relative aspect-square w-[min(54vh,56vw,520px)] min-w-64 overflow-hidden rounded-xl border border-border bg-panel shadow-md"
        data-testid="ai-generation-frame"
      >
        <div className="absolute inset-[9%] flex flex-col">
          <div className="h-2.5 w-20 animate-pulse rounded-full bg-border" />
          <div className="mt-[12%] h-4 w-3/5 animate-pulse rounded-full bg-border" />
          <div className="mt-2 h-2.5 w-2/5 animate-pulse rounded-full bg-muted" />
          <div className="mt-[9%] grid min-h-0 flex-1 grid-cols-[1.2fr_0.8fr] gap-[6%]">
            <div className="animate-pulse rounded-lg bg-background" />
            <div className="flex flex-col justify-between py-1">
              <div className="space-y-2">
                <div className="h-2.5 w-full animate-pulse rounded-full bg-border" />
                <div className="h-2.5 w-4/5 animate-pulse rounded-full bg-muted" />
              </div>
              <div className="h-8 w-3/4 animate-pulse rounded-full bg-muted" />
            </div>
          </div>
          <div className="mt-[8%] h-2 w-28 animate-pulse rounded-full bg-muted" />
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

  const statusLabel =
    state.status === "complete"
      ? "Design ready"
      : state.status === "failed"
        ? "Couldn’t finish the design"
        : state.status === "cancelled"
          ? "Generation stopped"
          : AI_GENERATION_STAGE_LABELS[state.stage]
  const canJump = state.hasCanvasMutation && !state.followEnabled
  const showActionNotice = state.status === "failed" || canJump

  return (
    <>
      {state.showGhost ? <GenerationGhost fading={state.ghostFading} /> : null}
      <span
        aria-live="polite"
        className="sr-only"
        data-testid="ai-generation-status"
        role="status"
      >
        {statusLabel}
      </span>
      {showActionNotice ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 z-20 flex justify-center px-4">
          <div
            className={`pointer-events-auto flex min-h-9 items-center gap-2 rounded-full border bg-panel px-2.5 py-1.5 text-xs shadow-md transition-colors ${
              state.status === "failed"
                ? "border-destructive/25 text-destructive"
                : "border-border text-foreground"
            }`}
            data-testid="ai-generation-action-notice"
            title={state.errorMessage ?? undefined}
          >
            {state.status === "failed" ? (
              <>
                <CircleAlert className="size-3.5 shrink-0" />
                <span>Couldn’t finish the design</span>
              </>
            ) : null}
            {canJump ? (
              <button
                className="flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-foreground transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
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
                className="ml-1 grid size-5 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                onClick={onDismiss}
                type="button"
              >
                <X className="size-3" />
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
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
              className="block h-full w-full touch-none bg-background outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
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
                <div className="rounded-lg border border-border bg-panel/96 px-3 py-2 text-sm text-foreground shadow-lg">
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

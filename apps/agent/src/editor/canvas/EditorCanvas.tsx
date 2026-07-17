import { CanvasRoot } from "@workspace/open-pencil-react"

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

export function EditorCanvas() {
  return (
    <main className="absolute inset-0">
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
          </>
        )}
      </CanvasRoot>
    </main>
  )
}

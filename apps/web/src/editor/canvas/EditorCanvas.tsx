import { CanvasRoot } from "@workspace/open-pencil-react"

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
            {(!ready || error) && (
              <div className="pointer-events-none absolute inset-0 grid place-items-center">
                <div className="rounded-editor-section border border-editor-border bg-editor-panel/96 px-3 py-2 text-ui-title text-editor-text shadow-editor-popover">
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

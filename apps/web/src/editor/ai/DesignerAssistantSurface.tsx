import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react"
import { AssistantModalPrimitive, useAui } from "@assistant-ui/react"
import { ChevronsDown, Maximize2, Minimize2, Sparkles, X } from "lucide-react"

import { AgentConnectionStatus } from "@/agent/AgentConnectionStatus"

import { DesignerThread } from "./DesignerThread"

export type AssistantSurfaceMode = "modal" | "dock"

const SURFACE_MODE_STORAGE_KEY = "designer.ai.surface-mode"
const DOCK_WIDTH_STORAGE_KEY = "designer.ai.dock-width"
const DEFAULT_DOCK_WIDTH = 440
const MIN_DOCK_WIDTH = 360
const MAX_DOCK_WIDTH = 560

function readStoredSurfaceMode(): AssistantSurfaceMode {
  if (typeof window === "undefined") {
    return "modal"
  }

  try {
    return window.localStorage.getItem(SURFACE_MODE_STORAGE_KEY) === "dock"
      ? "dock"
      : "modal"
  } catch {
    return "modal"
  }
}

function readStoredDockWidth() {
  if (typeof window === "undefined") {
    return DEFAULT_DOCK_WIDTH
  }

  try {
    const storedValue = window.localStorage.getItem(DOCK_WIDTH_STORAGE_KEY)
    if (storedValue === null) {
      return DEFAULT_DOCK_WIDTH
    }

    const storedWidth = Number(storedValue)
    return Number.isFinite(storedWidth)
      ? Math.min(MAX_DOCK_WIDTH, Math.max(MIN_DOCK_WIDTH, storedWidth))
      : DEFAULT_DOCK_WIDTH
  } catch {
    return DEFAULT_DOCK_WIDTH
  }
}

function persistPreference(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // The assistant remains usable when storage is unavailable.
  }
}

function AssistantHeader({
  mode,
  onClose,
  onToggleMode,
}: {
  mode: AssistantSurfaceMode
  onClose: () => void
  onToggleMode: () => void
}) {
  return (
    <div className="flex h-12 shrink-0 items-center gap-2 border-b border-editor-border px-3">
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-button-inset">
        <Sparkles className="size-3.5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-ui-title font-semibold text-editor-text">
          Designer AI
        </div>
        <div className="text-ui-meta">
          <AgentConnectionStatus />
        </div>
      </div>
      <button
        aria-label={
          mode === "modal" ? "Expand assistant" : "Collapse assistant"
        }
        className="hidden size-7 items-center justify-center rounded-full text-editor-text-muted transition-colors hover:bg-editor-control-hover hover:text-editor-text focus-visible:ring-2 focus-visible:ring-editor-focus focus-visible:outline-none md:flex"
        onClick={onToggleMode}
        title={mode === "modal" ? "Expand assistant" : "Collapse assistant"}
        type="button"
      >
        {mode === "modal" ? (
          <Maximize2 className="size-3.5" />
        ) : (
          <Minimize2 className="size-3.5" />
        )}
      </button>
      <button
        aria-label="Close assistant"
        className="flex size-7 items-center justify-center rounded-full text-editor-text-muted transition-colors hover:bg-editor-control-hover hover:text-editor-text focus-visible:ring-2 focus-visible:ring-editor-focus focus-visible:outline-none"
        onClick={onClose}
        title="Close assistant"
        type="button"
      >
        <X className="size-3.5" />
      </button>
    </div>
  )
}

function AssistantPanel({
  approvalErrorVersion,
  error,
  mode,
  onClose,
  onToggleMode,
  panelRef,
}: {
  approvalErrorVersion: number
  error: Error | null
  mode: AssistantSurfaceMode
  onClose: () => void
  onToggleMode: () => void
  panelRef?: React.RefObject<HTMLDivElement | null>
}) {
  return (
    <div
      className="flex size-full min-h-0 flex-col overflow-hidden bg-editor-panel/98 text-editor-text backdrop-blur-xl"
      ref={panelRef}
    >
      <AssistantHeader
        mode={mode}
        onClose={onClose}
        onToggleMode={onToggleMode}
      />
      <DesignerThread
        approvalErrorVersion={approvalErrorVersion}
        error={error}
      />
    </div>
  )
}

export function DesignerAssistantSurface({
  approvalErrorVersion,
  error,
}: {
  approvalErrorVersion: number
  error: Error | null
}) {
  const aui = useAui()
  const modalPanelRef = useRef<HTMLDivElement>(null)
  const resizeStartRef = useRef<{ pointerX: number; width: number } | null>(
    null
  )
  const [modalOpen, setModalOpen] = useState(false)
  const [surfaceMode, setSurfaceMode] = useState<AssistantSurfaceMode>(
    readStoredSurfaceMode
  )
  const [dockWidth, setDockWidth] = useState(readStoredDockWidth)

  useEffect(() => {
    return aui.on("thread.runStart", () => {
      if (surfaceMode === "modal") {
        setModalOpen(true)
      }
    })
  }, [aui, surfaceMode])

  const setMode = (mode: AssistantSurfaceMode) => {
    setSurfaceMode(mode)
    persistPreference(SURFACE_MODE_STORAGE_KEY, mode)
  }

  const focusModalComposer = () => {
    window.requestAnimationFrame(() => {
      modalPanelRef.current
        ?.querySelector("textarea")
        ?.focus({ preventScroll: true })
    })
  }

  const expandToDock = () => {
    setModalOpen(false)
    setMode("dock")
  }

  const collapseToModal = () => {
    setMode("modal")
    setModalOpen(true)
    focusModalComposer()
  }

  const closeDock = () => {
    setMode("modal")
    setModalOpen(false)
  }

  const handleResizeStart = (event: ReactPointerEvent<HTMLDivElement>) => {
    resizeStartRef.current = {
      pointerX: event.clientX,
      width: dockWidth,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const handleResizeMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const resizeStart = resizeStartRef.current
    if (!resizeStart) {
      return
    }

    const nextWidth = resizeStart.width + resizeStart.pointerX - event.clientX
    setDockWidth(Math.min(MAX_DOCK_WIDTH, Math.max(MIN_DOCK_WIDTH, nextWidth)))
  }

  const handleResizeEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!resizeStartRef.current) {
      return
    }

    resizeStartRef.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    persistPreference(DOCK_WIDTH_STORAGE_KEY, String(dockWidth))
  }

  const resizeDockBy = (delta: number) => {
    const nextWidth = Math.min(
      MAX_DOCK_WIDTH,
      Math.max(MIN_DOCK_WIDTH, dockWidth + delta)
    )
    setDockWidth(nextWidth)
    persistPreference(DOCK_WIDTH_STORAGE_KEY, String(nextWidth))
  }

  return (
    <>
      {surfaceMode === "modal" ? (
        <AssistantModalPrimitive.Root
          onOpenChange={setModalOpen}
          open={modalOpen}
          unstable_openOnRunStart={false}
        >
          <AssistantModalPrimitive.Anchor className="fixed right-4 bottom-4 z-40 size-12 max-sm:right-2 max-sm:bottom-2">
            <AssistantModalPrimitive.Trigger asChild>
              <button
                aria-label="Open Designer AI"
                className="group relative grid size-12 place-items-center rounded-full border border-editor-border bg-primary text-primary-foreground shadow-editor-panel transition-[transform,box-shadow] duration-200 hover:scale-105 hover:shadow-editor-popover focus-visible:ring-3 focus-visible:ring-editor-focus/40 focus-visible:outline-none active:scale-95"
                type="button"
              >
                <Sparkles className="absolute size-5 transition-[transform,opacity] duration-200 group-data-[state=open]:scale-50 group-data-[state=open]:rotate-90 group-data-[state=open]:opacity-0" />
                <ChevronsDown className="absolute size-5 scale-50 -rotate-90 opacity-0 transition-[transform,opacity] duration-200 group-data-[state=open]:scale-100 group-data-[state=open]:rotate-0 group-data-[state=open]:opacity-100" />
              </button>
            </AssistantModalPrimitive.Trigger>
          </AssistantModalPrimitive.Anchor>
          <AssistantModalPrimitive.Content
            align="end"
            className="z-50 h-[min(680px,calc(100dvh-6rem))] w-[min(416px,calc(100vw-2rem))] origin-bottom-right overflow-hidden rounded-[1.4rem] border border-editor-border bg-editor-panel p-0 shadow-[0_24px_80px_rgba(0,0,0,0.18)] outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=closed]:slide-out-to-bottom-2 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=open]:slide-in-from-bottom-2 max-sm:h-[calc(100dvh-4.75rem)] max-sm:w-[calc(100vw-1rem)]"
            dissmissOnInteractOutside={false}
            onOpenAutoFocus={(event) => {
              event.preventDefault()
              focusModalComposer()
            }}
            side="top"
            sideOffset={12}
          >
            <AssistantPanel
              approvalErrorVersion={approvalErrorVersion}
              error={error}
              mode="modal"
              onClose={() => setModalOpen(false)}
              onToggleMode={expandToDock}
              panelRef={modalPanelRef}
            />
          </AssistantModalPrimitive.Content>
        </AssistantModalPrimitive.Root>
      ) : null}

      {surfaceMode === "dock" ? (
        <aside
          aria-label="Designer AI"
          className="fixed top-20 right-4 bottom-4 z-20 flex min-h-0 overflow-hidden rounded-editor-panel border border-editor-border bg-editor-panel/98 shadow-[0_24px_80px_rgba(0,0,0,0.16)] backdrop-blur-xl max-md:top-16 max-md:right-2 max-md:bottom-2 max-md:left-2 max-md:w-auto!"
          style={{ width: dockWidth }}
        >
          <div
            aria-label="Resize assistant"
            aria-orientation="vertical"
            className="group absolute inset-y-0 left-0 z-10 hidden w-2 -translate-x-1/2 cursor-col-resize touch-none items-center justify-center md:flex"
            onKeyDown={(event) => {
              if (event.key === "ArrowLeft") {
                event.preventDefault()
                resizeDockBy(16)
              } else if (event.key === "ArrowRight") {
                event.preventDefault()
                resizeDockBy(-16)
              }
            }}
            onPointerCancel={handleResizeEnd}
            onPointerDown={handleResizeStart}
            onPointerMove={handleResizeMove}
            onPointerUp={handleResizeEnd}
            role="separator"
            tabIndex={0}
          >
            <span className="h-12 w-1 rounded-full bg-editor-border transition-colors group-hover:bg-editor-text-muted group-focus:bg-editor-text-muted" />
          </div>
          <AssistantPanel
            approvalErrorVersion={approvalErrorVersion}
            error={error}
            mode="dock"
            onClose={closeDock}
            onToggleMode={collapseToModal}
          />
        </aside>
      ) : null}
    </>
  )
}

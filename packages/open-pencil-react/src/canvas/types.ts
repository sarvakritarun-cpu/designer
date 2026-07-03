import type { ReactNode, RefObject } from "react"

import type { SceneNode } from "@open-pencil/core/scene-graph"

export type CanvasRenderLayer = "full" | "scene" | "overlays"

export type UseCanvasOptions = {
  layer?: CanvasRenderLayer
  showRulers?: boolean
  preserveDrawingBuffer?: boolean
  onReady?: () => void
  onError?: (error: Error) => void
}

export type UseCanvasReturn = {
  ready: boolean
  error: Error | null
  render: () => void
  renderNow: () => void
  hitTestSectionTitle: (canvasX: number, canvasY: number) => SceneNode | null
  hitTestComponentLabel: (canvasX: number, canvasY: number) => SceneNode | null
  hitTestFrameTitle: (canvasX: number, canvasY: number) => SceneNode | null
}

export type UseCanvasInputOptions = {
  enabled?: boolean
  onCursorMove?: (canvasX: number, canvasY: number) => void
  hitTestSectionTitle?: (canvasX: number, canvasY: number) => SceneNode | null
  hitTestComponentLabel?: (canvasX: number, canvasY: number) => SceneNode | null
  hitTestFrameTitle?: (canvasX: number, canvasY: number) => SceneNode | null
}

export type UseCanvasInputReturn = {
  isPanning: boolean
  cursorCanvasX: number | null
  cursorCanvasY: number | null
}

export type UseCanvasDropReturn = {
  isDraggingOver: boolean
}

export type CanvasRootRenderProps = UseCanvasReturn &
  UseCanvasDropReturn &
  UseCanvasInputReturn & {
    canvasRef: RefObject<HTMLCanvasElement | null>
  }

export type CanvasRootProps = UseCanvasOptions & {
  input?: boolean
  children: (props: CanvasRootRenderProps) => ReactNode
}

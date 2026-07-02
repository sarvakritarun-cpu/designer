import type { CanvasKit, Surface } from "canvaskit-wasm"

import type { SkiaRenderer } from "@open-pencil/core/canvas"
import type { Editor } from "@open-pencil/core/editor"

import type { UseCanvasOptions } from "./types"

type CanvasGLContext = ReturnType<CanvasKit["MakeGrContext"]>

export type CanvasSurfaceState = {
  renderer: SkiaRenderer | null
  glContext: CanvasGLContext | null
}

export function sizeCanvas(canvas: HTMLCanvasElement) {
  const dpr = window.devicePixelRatio || 1
  canvas.width = Math.max(1, Math.floor(canvas.clientWidth * dpr))
  canvas.height = Math.max(1, Math.floor(canvas.clientHeight * dpr))
}

export function makeGLSurface(
  ck: CanvasKit,
  canvas: HTMLCanvasElement,
  editor: Editor,
  options: UseCanvasOptions | undefined,
  glContext: CanvasGLContext | null
): { surface: Surface | null; glContext: CanvasGLContext | null } {
  let context = glContext

  if (!context) {
    const attributes = options?.preserveDrawingBuffer
      ? { preserveDrawingBuffer: 1 }
      : undefined
    const handle = ck.GetWebGLContext(canvas, attributes)
    if (!handle) {
      return { surface: null, glContext: context }
    }
    context = ck.MakeGrContext(handle)
  }

  if (!context) {
    return { surface: null, glContext: context }
  }

  const preferredSpace = editor.graph.documentColorSpace
  const colorSpaces =
    preferredSpace === "display-p3"
      ? [ck.ColorSpace.DISPLAY_P3, ck.ColorSpace.SRGB]
      : [ck.ColorSpace.SRGB]

  for (const colorSpace of colorSpaces) {
    const surface = ck.MakeOnScreenGLSurface(
      context,
      canvas.width,
      canvas.height,
      colorSpace
    )
    if (surface) {
      return { surface, glContext: context }
    }
  }

  return { surface: null, glContext: context }
}

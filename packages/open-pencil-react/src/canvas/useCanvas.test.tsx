import { render, screen, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { createEditor } from "@open-pencil/core/editor"

import { OpenPencilProvider } from "../editor/context"
import { CanvasRoot } from "./CanvasRoot"

const canvasMocks = vi.hoisted(() => {
  const renderer = {
    destroy: vi.fn(),
    hitTestComponentLabel: vi.fn(() => null),
    hitTestFrameTitle: vi.fn(() => null),
    hitTestSectionTitle: vi.fn(() => null),
    loadFonts: vi.fn(() => Promise.resolve()),
    renderFromEditorState: vi.fn(),
    replaceSurface: vi.fn(),
  }

  const glContext = {
    delete: vi.fn(),
  }

  const canvasKit = {
    ColorSpace: {
      DISPLAY_P3: "display-p3",
      SRGB: "srgb",
    },
    GetWebGLContext: vi.fn(() => 1),
    MakeGrContext: vi.fn(() => glContext),
    MakeOnScreenGLSurface: vi.fn(() => ({ id: "surface" })),
  }

  return {
    canvasKit,
    glContext,
    renderer,
    SkiaRenderer: vi.fn(function MockSkiaRenderer() {
      return renderer
    }),
    getCanvasKit: vi.fn(() => Promise.resolve(canvasKit)),
  }
})

vi.mock("@open-pencil/core/canvaskit", () => ({
  getCanvasKit: canvasMocks.getCanvasKit,
}))

vi.mock("@open-pencil/core/canvas", () => ({
  SkiaRenderer: canvasMocks.SkiaRenderer,
}))

function CanvasProbe() {
  return (
    <CanvasRoot input={false}>
      {({ canvasRef, ready, error }) => (
        <canvas
          data-error={error?.message ?? ""}
          data-ready={ready ? "true" : "false"}
          data-testid="canvas"
          ref={canvasRef}
        />
      )}
    </CanvasRoot>
  )
}

describe("useCanvas", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    Object.defineProperty(HTMLCanvasElement.prototype, "clientWidth", {
      configurable: true,
      value: 640,
    })
    Object.defineProperty(HTMLCanvasElement.prototype, "clientHeight", {
      configurable: true,
      value: 480,
    })
    HTMLCanvasElement.prototype.getContext = vi.fn(
      () => ({})
    ) as unknown as typeof HTMLCanvasElement.prototype.getContext
    window.requestAnimationFrame = ((callback: FrameRequestCallback) => {
      return window.setTimeout(() => callback(performance.now()), 0)
    }) as typeof window.requestAnimationFrame
    window.cancelAnimationFrame = ((id: number) => {
      window.clearTimeout(id)
    }) as typeof window.cancelAnimationFrame
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("creates a CanvasKit renderer, renders, and cleans up", async () => {
    const editor = createEditor()
    editor.createShape("RECTANGLE", 0, 0, 100, 100)

    const { unmount } = render(
      <OpenPencilProvider editor={editor}>
        <CanvasProbe />
      </OpenPencilProvider>
    )

    await waitFor(() => {
      expect(screen.getByTestId("canvas").dataset.ready).toBe("true")
    })

    expect(canvasMocks.getCanvasKit).toHaveBeenCalledTimes(1)
    expect(canvasMocks.SkiaRenderer).toHaveBeenCalledTimes(1)
    expect(canvasMocks.renderer.loadFonts).toHaveBeenCalledTimes(1)
    expect(canvasMocks.renderer.renderFromEditorState).toHaveBeenCalled()
    expect(editor.canvasRenderers).toHaveLength(1)

    unmount()

    expect(canvasMocks.renderer.destroy).toHaveBeenCalledTimes(1)
    expect(canvasMocks.glContext.delete).toHaveBeenCalledTimes(1)
    expect(editor.canvasRenderers).toHaveLength(0)
  })
})

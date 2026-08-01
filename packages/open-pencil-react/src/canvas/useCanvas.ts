import { useCallback, useEffect, useRef, useState, type RefObject } from "react"
import type { CanvasKit } from "canvaskit-wasm"

import { SkiaRenderer } from "@open-pencil/core/canvas"
import { getCanvasKit } from "@open-pencil/core/canvaskit"

import { useEditor } from "../editor/context"
import { makeGLSurface, sizeCanvas } from "./surface"
import { hydrateDocumentFonts } from "./fonts"
import type { UseCanvasOptions, UseCanvasReturn } from "./types"

export function useCanvas(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  options?: UseCanvasOptions
): UseCanvasReturn {
  const editor = useEditor()
  const optionsRef = useRef(options)
  const ckRef = useRef<CanvasKit | null>(null)
  const rendererRef = useRef<SkiaRenderer | null>(null)
  const glContextRef = useRef<ReturnType<CanvasKit["MakeGrContext"]> | null>(
    null
  )
  const lifecycleTokenRef = useRef(0)
  const renderFrameRef = useRef<number | null>(null)
  const resizeFrameRef = useRef<number | null>(null)
  const dirtyRef = useRef(true)
  const lastRenderVersionRef = useRef(-1)
  const lastSelectedIdsRef = useRef<Set<string> | null>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    optionsRef.current = options
  }, [options])

  const destroySurface = useCallback(() => {
    if (renderFrameRef.current !== null) {
      cancelAnimationFrame(renderFrameRef.current)
      renderFrameRef.current = null
    }
    if (resizeFrameRef.current !== null) {
      cancelAnimationFrame(resizeFrameRef.current)
      resizeFrameRef.current = null
    }
    if (rendererRef.current) {
      editor.removeCanvasRenderer(rendererRef.current)
    }
    rendererRef.current?.destroy()
    rendererRef.current = null
    glContextRef.current?.delete()
    glContextRef.current = null
  }, [editor])

  const shouldShowRulers = useCallback(() => {
    return optionsRef.current?.showRulers ?? true
  }, [])

  const renderNow = useCallback(() => {
    const renderer = rendererRef.current
    if (!renderer) {
      return
    }

    renderer.renderFromEditorState(
      editor.state,
      editor.graph,
      editor.textEditor,
      canvasRef.current?.clientWidth ?? 0,
      canvasRef.current?.clientHeight ?? 0,
      shouldShowRulers(),
      optionsRef.current?.layer ?? "full"
    )

    lastRenderVersionRef.current = editor.state.renderVersion
    lastSelectedIdsRef.current = editor.state.selectedIds
  }, [canvasRef, editor, shouldShowRulers])

  const render = useCallback(
    function scheduleRender() {
      dirtyRef.current = true
      if (renderFrameRef.current !== null) {
        return
      }

      renderFrameRef.current = requestAnimationFrame(() => {
        renderFrameRef.current = null

        if (editor.state.loading) {
          scheduleRender()
          return
        }

        const versionChanged =
          editor.state.renderVersion !== lastRenderVersionRef.current
        const selectionChanged =
          editor.state.selectedIds !== lastSelectedIdsRef.current

        if (dirtyRef.current || versionChanged || selectionChanged) {
          dirtyRef.current = false
          renderNow()
        }
      })
    },
    [editor, renderNow]
  )

  const createSurface = useCallback(
    (canvas: HTMLCanvasElement, reloadFonts = false) => {
      const ck = ckRef.current
      if (!ck) {
        return
      }

      if (rendererRef.current) {
        editor.removeCanvasRenderer(rendererRef.current)
      }
      rendererRef.current?.destroy()
      rendererRef.current = null
      glContextRef.current?.delete()
      glContextRef.current = null

      sizeCanvas(canvas)

      const result = makeGLSurface(
        ck,
        canvas,
        editor,
        optionsRef.current,
        glContextRef.current
      )
      glContextRef.current = result.glContext

      if (!result.surface) {
        canvas.dataset.surfaceError = "webgl"
        throw new Error("Unable to create OpenPencil WebGL surface")
      }

      const glContext = canvas.getContext("webgl2")
      const renderer = new SkiaRenderer(ck, result.surface, glContext)
      rendererRef.current = renderer
      editor.setCanvasKit(ck, renderer)
      canvas.dataset.ready = "true"

      if (reloadFonts) {
        void renderer.loadFonts(renderNow).then(renderNow)
      }
    },
    [editor, renderNow]
  )

  const resizeCanvas = useCallback(
    (canvas: HTMLCanvasElement) => {
      const ck = ckRef.current
      const renderer = rendererRef.current

      if (!ck || !renderer) {
        createSurface(canvas)
        return
      }

      sizeCanvas(canvas)

      const result = makeGLSurface(
        ck,
        canvas,
        editor,
        optionsRef.current,
        glContextRef.current
      )
      glContextRef.current = result.glContext

      if (!result.surface) {
        createSurface(canvas, true)
        return
      }

      renderer.replaceSurface(result.surface)
      renderNow()
    },
    [createSurface, editor, renderNow]
  )

  useEffect(() => {
    const token = lifecycleTokenRef.current + 1
    lifecycleTokenRef.current = token

    function isStale() {
      return lifecycleTokenRef.current !== token
    }

    async function init() {
      const canvas = canvasRef.current
      if (!canvas || isStale()) {
        return
      }

      try {
        ckRef.current = await getCanvasKit()
        if (isStale()) {
          return
        }

        await new Promise((resolve) => {
          requestAnimationFrame(resolve)
        })
        if (isStale()) {
          return
        }

        createSurface(canvas)
        await rendererRef.current?.loadFonts(renderNow)
        if (isStale()) {
          return
        }

        try {
          const missingFonts = await hydrateDocumentFonts(editor)
          if (missingFonts.length > 0) {
            console.warn(
              "Some document fonts were unavailable and use an Inter fallback:",
              missingFonts
            )
          }
        } catch (fontError) {
          console.warn("Document font hydration failed:", fontError)
        }
        if (isStale()) {
          return
        }

        renderNow()
        setError(null)
        setReady(true)
        optionsRef.current?.onReady?.()
      } catch (unknownError) {
        const nextError =
          unknownError instanceof Error
            ? unknownError
            : new Error("Failed to initialize OpenPencil canvas")
        if (!isStale()) {
          setError(nextError)
          optionsRef.current?.onError?.(nextError)
        }
      }
    }

    void init()

    return () => {
      lifecycleTokenRef.current += 1
      destroySurface()
    }
  }, [canvasRef, createSurface, destroySurface, editor, renderNow])

  useEffect(() => {
    const stops = [
      editor.onEditorEvent("render:requested", render),
      editor.onEditorEvent("repaint:requested", render),
      editor.onEditorEvent("viewport:changed", render),
      editor.onEditorEvent("selection:changed", render),
    ]

    return () => {
      for (const stop of stops) {
        stop()
      }
    }
  }, [editor, render])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      return undefined
    }

    const scheduleResize = () => {
      if (resizeFrameRef.current !== null) {
        return
      }

      resizeFrameRef.current = requestAnimationFrame(() => {
        resizeFrameRef.current = null
        const currentCanvas = canvasRef.current
        if (currentCanvas && ckRef.current) {
          resizeCanvas(currentCanvas)
        }
      })
    }

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(scheduleResize)
      observer.observe(canvas)
      return () => {
        observer.disconnect()
      }
    }

    window.addEventListener("resize", scheduleResize)
    return () => {
      window.removeEventListener("resize", scheduleResize)
    }
  }, [canvasRef, resizeCanvas])

  const hitTestSectionTitle = useCallback(
    (canvasX: number, canvasY: number) => {
      return (
        rendererRef.current?.hitTestSectionTitle(
          editor.graph,
          canvasX,
          canvasY
        ) ?? null
      )
    },
    [editor]
  )

  const hitTestComponentLabel = useCallback(
    (canvasX: number, canvasY: number) => {
      return (
        rendererRef.current?.hitTestComponentLabel(
          editor.graph,
          canvasX,
          canvasY
        ) ?? null
      )
    },
    [editor]
  )

  const hitTestFrameTitle = useCallback(
    (canvasX: number, canvasY: number) => {
      return (
        rendererRef.current?.hitTestFrameTitle(
          editor.graph,
          canvasX,
          canvasY,
          editor.state.selectedIds
        ) ?? null
      )
    },
    [editor]
  )

  return {
    ready,
    error,
    render,
    renderNow,
    hitTestSectionTitle,
    hitTestComponentLabel,
    hitTestFrameTitle,
  }
}

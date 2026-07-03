import { useEffect, useRef, type RefObject } from "react"

import type { Editor } from "@open-pencil/core/editor"
import type { Vector } from "@open-pencil/core/types"

import { useEditor } from "../../editor/context"
import { extractImageFilesFromClipboard } from "../drop/use"

export type UseCanvasClipboardOptions = {
  enabled?: boolean
  getPastePosition?: () => Vector | null
}

function canvasCenter(canvas: HTMLCanvasElement, editor: Editor): Vector {
  return editor.screenToCanvas(canvas.clientWidth / 2, canvas.clientHeight / 2)
}

export function useCanvasClipboard(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  options?: UseCanvasClipboardOptions
) {
  const editor = useEditor()
  const optionsRef = useRef(options)

  useEffect(() => {
    optionsRef.current = options
  }, [options])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      return undefined
    }

    function isDocumentClipboardEnabled() {
      return (
        optionsRef.current?.enabled !== false && !editor.state.editingTextId
      )
    }

    function pastePosition() {
      return (
        optionsRef.current?.getPastePosition?.() ??
        (canvas ? canvasCenter(canvas, editor) : null)
      )
    }

    function handleCopy(event: ClipboardEvent) {
      if (!isDocumentClipboardEnabled() || !event.clipboardData) {
        return
      }

      event.preventDefault()
      void editor.writeCopyData(event.clipboardData)
    }

    function handleCut(event: ClipboardEvent) {
      if (!isDocumentClipboardEnabled() || !event.clipboardData) {
        return
      }

      event.preventDefault()
      void editor.writeCopyData(event.clipboardData)
      editor.deleteSelected()
    }

    function handlePaste(event: ClipboardEvent) {
      if (!isDocumentClipboardEnabled()) {
        return
      }

      const files = extractImageFilesFromClipboard(event)
      const position = pastePosition()
      if (files.length && position) {
        event.preventDefault()
        void editor.placeImageFiles(files, position.x, position.y)
        return
      }

      const html = event.clipboardData?.getData("text/html")
      if (!html) {
        return
      }

      event.preventDefault()
      void editor.pasteFromHTML(html, position ?? undefined)
    }

    canvas.addEventListener("copy", handleCopy)
    canvas.addEventListener("cut", handleCut)
    canvas.addEventListener("paste", handlePaste)

    return () => {
      canvas.removeEventListener("copy", handleCopy)
      canvas.removeEventListener("cut", handleCut)
      canvas.removeEventListener("paste", handlePaste)
    }
  }, [canvasRef, editor])
}

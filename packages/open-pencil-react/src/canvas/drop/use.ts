import { useEffect, useState, type RefObject } from "react"

import { useEditor } from "../../editor/context"

const ACCEPTED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/avif",
])

type FileCollection = ArrayLike<File> | Iterable<File> | null | undefined

function fileCollectionToArray(files: FileCollection): File[] {
  if (!files) {
    return []
  }

  if (Symbol.iterator in Object(files)) {
    return Array.from(files as Iterable<File>)
  }

  return Array.from(
    { length: (files as ArrayLike<File>).length },
    (_, index) => (files as ArrayLike<File>)[index]
  )
}

export function filterImageFiles(files: FileCollection): File[] {
  return fileCollectionToArray(files).filter((file) =>
    ACCEPTED_IMAGE_TYPES.has(file.type)
  )
}

export function hasImageFiles(event: DragEvent): boolean {
  const dataTransfer = event.dataTransfer
  if (!dataTransfer || !Array.from(dataTransfer.types).includes("Files")) {
    return false
  }

  for (const item of Array.from(dataTransfer.items)) {
    if (item.kind === "file" && ACCEPTED_IMAGE_TYPES.has(item.type)) {
      return true
    }
  }
  return false
}

export function extractImageFilesFromClipboard(event: ClipboardEvent): File[] {
  return filterImageFiles(event.clipboardData?.files)
}

export type UseCanvasDropOptions = {
  enabled?: boolean
}

export type UseCanvasDropReturn = {
  isDraggingOver: boolean
}

export function useCanvasDrop(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  options?: UseCanvasDropOptions
): UseCanvasDropReturn {
  const editor = useEditor()
  const [isDraggingOver, setIsDraggingOver] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || options?.enabled === false) {
      return undefined
    }
    const targetCanvas = canvas

    function handleDragOver(event: DragEvent) {
      if (!hasImageFiles(event)) {
        return
      }

      event.preventDefault()
      if (event.dataTransfer) {
        event.dataTransfer.dropEffect = "copy"
      }
      setIsDraggingOver(true)
    }

    function handleDragEnter(event: DragEvent) {
      if (!hasImageFiles(event)) {
        return
      }

      event.preventDefault()
      setIsDraggingOver(true)
    }

    function handleDragLeave() {
      setIsDraggingOver(false)
    }

    function handleDrop(event: DragEvent) {
      event.preventDefault()
      setIsDraggingOver(false)

      const files = filterImageFiles(event.dataTransfer?.files)
      if (!files.length) {
        return
      }

      const rect = targetCanvas.getBoundingClientRect()
      const sx = event.clientX - rect.left
      const sy = event.clientY - rect.top
      const { x: cx, y: cy } = editor.screenToCanvas(sx, sy)
      void editor.placeImageFiles(files, cx, cy)
    }

    targetCanvas.addEventListener("dragover", handleDragOver)
    targetCanvas.addEventListener("dragenter", handleDragEnter)
    targetCanvas.addEventListener("dragleave", handleDragLeave)
    targetCanvas.addEventListener("drop", handleDrop)

    return () => {
      targetCanvas.removeEventListener("dragover", handleDragOver)
      targetCanvas.removeEventListener("dragenter", handleDragEnter)
      targetCanvas.removeEventListener("dragleave", handleDragLeave)
      targetCanvas.removeEventListener("drop", handleDrop)
    }
  }, [canvasRef, editor, options?.enabled])

  return { isDraggingOver }
}

import { useEffect, useState } from "react"
import {
  CANVAS_BG_COLOR,
  CANVAS_BG_COLOR_DARK,
} from "@open-pencil/core/constants"
import type { Editor } from "@workspace/open-pencil-react"
import { useTheme } from "@/components/theme-provider"

import { AIAssistantDock } from "./ai/AIAssistantDock"
import { EditorCanvas } from "./canvas/EditorCanvas"
import { EditorInspector } from "./inspector/EditorInspector"
import { EditorToolbar } from "./toolbar/EditorToolbar"

const DOCUMENT_TITLE_STORAGE_KEY = "open-pencil.document-title"

function EditorThemeSync({ editor }: { editor: Editor }) {
  const { resolvedTheme } = useTheme()

  useEffect(() => {
    const syncCanvasTheme = () => {
      const color =
        resolvedTheme === "dark" ? CANVAS_BG_COLOR_DARK : CANVAS_BG_COLOR
      editor.setPageColor({ ...color })
    }
    const handlePageChanged = () => {
      queueMicrotask(syncCanvasTheme)
    }

    syncCanvasTheme()
    return editor.onEditorEvent("page:changed", handlePageChanged)
  }, [editor, resolvedTheme])

  return null
}

export function EditorShell({ editor }: { editor: Editor }) {
  const [documentTitle, setDocumentTitle] = useState(() => {
    if (typeof window === "undefined") {
      return editor.state.documentName || "Untitled"
    }

    return (
      window.localStorage.getItem(DOCUMENT_TITLE_STORAGE_KEY) ||
      editor.state.documentName ||
      "Untitled"
    )
  })

  useEffect(() => {
    window.localStorage.setItem(DOCUMENT_TITLE_STORAGE_KEY, documentTitle)
  }, [documentTitle])

  return (
    <div className="relative h-dvh w-dvw overflow-hidden bg-editor-canvas text-editor-text">
      <EditorThemeSync editor={editor} />
      <div className="pointer-events-none absolute inset-x-0 top-4 z-30 px-3">
        <div className="pointer-events-auto mx-auto flex w-fit">
          <EditorToolbar editor={editor} />
        </div>
      </div>
      <EditorCanvas />
      <EditorInspector
        documentTitle={documentTitle}
        onDocumentTitleCommit={setDocumentTitle}
      />
      <AIAssistantDock />
    </div>
  )
}

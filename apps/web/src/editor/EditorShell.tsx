import { useEffect, useState } from "react"
import type { Editor } from "@workspace/open-pencil-react"

import { AIAssistantDock } from "./ai/AIAssistantDock"
import { EditorCanvas } from "./canvas/EditorCanvas"
import { EditorInspector } from "./inspector/EditorInspector"
import { EditorToolbar } from "./toolbar/EditorToolbar"

const DOCUMENT_TITLE_STORAGE_KEY = "open-pencil.document-title"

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
    <div className="relative h-dvh w-dvw overflow-hidden bg-background text-foreground">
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

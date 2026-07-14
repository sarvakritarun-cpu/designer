import { useEditorShortcuts, type Editor } from "@workspace/open-pencil-react"

import { EditorShell } from "./EditorShell"

export function EditorApp({
  documentTitle,
  editor,
  onDocumentTitleCommit,
}: {
  documentTitle: string
  editor: Editor
  onDocumentTitleCommit: (title: string) => void
}) {
  useEditorShortcuts()

  return (
    <EditorShell
      documentTitle={documentTitle}
      editor={editor}
      onDocumentTitleCommit={onDocumentTitleCommit}
    />
  )
}

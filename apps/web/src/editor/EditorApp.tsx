import { useEditorShortcuts, type Editor } from "@workspace/open-pencil-react"

import type { DocumentPersistence } from "./persistence/use-document-persistence"
import { EditorShell } from "./EditorShell"

export function EditorApp({
  documentTitle,
  editor,
  onDocumentTitleCommit,
  persistence,
}: {
  documentTitle: string
  editor: Editor
  onDocumentTitleCommit: (title: string) => void
  persistence: DocumentPersistence
}) {
  useEditorShortcuts()

  return (
    <EditorShell
      documentTitle={documentTitle}
      editor={editor}
      onDocumentTitleCommit={onDocumentTitleCommit}
      persistence={persistence}
    />
  )
}

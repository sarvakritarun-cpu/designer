import { useEditorShortcuts, type Editor } from "@workspace/open-pencil-react"

import { EditorShell } from "./EditorShell"

function EditableShortcuts() {
  useEditorShortcuts()
  return null
}

export function EditorApp({
  documentTitle,
  editor,
  onDocumentTitleCommit,
  readOnly = false,
}: {
  documentTitle: string
  editor: Editor
  onDocumentTitleCommit: (title: string) => void
  readOnly?: boolean
}) {
  return (
    <>
      {!readOnly && <EditableShortcuts />}
      <div className={readOnly ? "pointer-events-none h-full" : "h-full"}>
        <EditorShell
          documentTitle={documentTitle}
          editor={editor}
          onDocumentTitleCommit={onDocumentTitleCommit}
        />
      </div>
    </>
  )
}

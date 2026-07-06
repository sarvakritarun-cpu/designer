import { useEditorShortcuts, type Editor } from "@workspace/open-pencil-react"

import { EditorShell } from "./EditorShell"

export function EditorApp({ editor }: { editor: Editor }) {
  useEditorShortcuts()

  return <EditorShell editor={editor} />
}

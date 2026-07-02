import { createContext, useContext, type Context, type ReactNode } from "react"

import type { Editor } from "@open-pencil/core/editor"

const EditorContext: Context<Editor | null> = createContext<Editor | null>(null)

export type OpenPencilProviderProps = {
  editor: Editor
  children?: ReactNode
}

export function OpenPencilProvider({
  editor,
  children,
}: OpenPencilProviderProps) {
  return (
    <EditorContext.Provider value={editor}>{children}</EditorContext.Provider>
  )
}

export function useEditor(): Editor {
  const editor = useContext(EditorContext)

  if (!editor) {
    throw new Error(
      "[open-pencil-react] useEditor() called outside OpenPencilProvider"
    )
  }

  return editor
}

export { EditorContext }

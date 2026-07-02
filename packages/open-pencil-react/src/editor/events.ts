import { useEffect, useRef } from "react"

import type { EditorEventName, EditorEvents } from "@open-pencil/core/editor"

import { useEditor } from "./context"

export function useEditorEvent<K extends EditorEventName>(
  event: K,
  handler: EditorEvents[K]
) {
  const editor = useEditor()
  const handlerRef = useRef(handler)

  useEffect(() => {
    handlerRef.current = handler
  }, [handler])

  useEffect(() => {
    const listener = ((...args: Parameters<EditorEvents[K]>) => {
      const currentHandler = handlerRef.current as (
        ...args: Parameters<EditorEvents[K]>
      ) => void
      currentHandler(...args)
    }) as EditorEvents[K]

    return editor.onEditorEvent(event, listener)
  }, [editor, event])
}

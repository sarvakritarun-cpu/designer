import { useEffect, useMemo } from "react"

import { OpenPencilProvider, type Editor } from "@workspace/open-pencil-react"
import { AgentBridgeProvider } from "@/agent/AgentBridgeProvider"
import { EditorApp } from "@/editor/EditorApp"
import { createEmptyEditor } from "@/editor/create-editor"

declare global {
  interface Window {
    openPencilReactPhase1?: {
      editor: Editor
    }
  }
}

export function App() {
  const editor = useMemo(() => createEmptyEditor(), [])

  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("test")) {
      return undefined
    }

    window.openPencilReactPhase1 = { editor }

    return () => {
      delete window.openPencilReactPhase1
    }
  }, [editor])

  return (
    <OpenPencilProvider editor={editor}>
      <AgentBridgeProvider editor={editor}>
        <EditorApp editor={editor} />
      </AgentBridgeProvider>
    </OpenPencilProvider>
  )
}

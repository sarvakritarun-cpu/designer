import { useCallback, useSyncExternalStore } from "react"

import type { Editor, EditorEventName } from "@open-pencil/core/editor"

import { useEditor } from "./context"

const STORE_EVENTS = [
  "render:requested",
  "repaint:requested",
  "graph:replaced",
  "node:created",
  "node:updated",
  "node:deleted",
  "node:reparented",
  "node:reordered",
  "selection:changed",
  "tool:changed",
  "page:changed",
  "viewport:changed",
] as const satisfies readonly EditorEventName[]

type EditorStore = {
  version: number
  listeners: Set<() => void>
  stop: () => void
}

const stores = new WeakMap<Editor, EditorStore>()

function createStore(editor: Editor): EditorStore {
  const store: EditorStore = {
    version: 0,
    listeners: new Set(),
    stop: () => {},
  }

  function notify() {
    store.version += 1
    for (const listener of store.listeners) {
      listener()
    }
  }

  const stops = STORE_EVENTS.map((event) => editor.onEditorEvent(event, notify))
  store.stop = () => {
    for (const stop of stops) {
      stop()
    }
  }

  return store
}

function getStore(editor: Editor): EditorStore {
  const existing = stores.get(editor)
  if (existing) {
    return existing
  }

  const store = createStore(editor)
  stores.set(editor, store)
  return store
}

function subscribeEditor(editor: Editor, listener: () => void) {
  const store = getStore(editor)
  store.listeners.add(listener)

  return () => {
    store.listeners.delete(listener)
    if (store.listeners.size === 0) {
      store.stop()
      stores.delete(editor)
    }
  }
}

export function useEditorVersion(): number {
  const editor = useEditor()
  const subscribe = useCallback(
    (listener: () => void) => subscribeEditor(editor, listener),
    [editor]
  )
  const getSnapshot = useCallback(() => getStore(editor).version, [editor])

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

export { subscribeEditor }

import type { Editor } from "@open-pencil/core/editor"

type AgentViewportState = {
  active: boolean
  autoFocused: boolean
  generatedNodeIds: Set<string>
  followEnabled: boolean
}

const viewportStates = new WeakMap<Editor, AgentViewportState>()

function getOrCreateViewportState(editor: Editor) {
  const existing = viewportStates.get(editor)
  if (existing) return existing

  const state: AgentViewportState = {
    active: false,
    autoFocused: false,
    generatedNodeIds: new Set(),
    followEnabled: true,
  }
  viewportStates.set(editor, state)
  return state
}

function selectGeneratedNodes(editor: Editor, state: AgentViewportState) {
  const nodeIds = [...state.generatedNodeIds].filter((id) =>
    Boolean(editor.graph.getNode(id))
  )
  if (nodeIds.length === 0) return false

  editor.select(nodeIds)
  editor.zoomToSelection()
  return true
}

export function beginAgentViewportRun(editor: Editor) {
  viewportStates.set(editor, {
    active: true,
    autoFocused: false,
    generatedNodeIds: new Set(),
    followEnabled: true,
  })
}

export function endAgentViewportRun(editor: Editor) {
  const state = viewportStates.get(editor)
  if (state) state.active = false
}

export function disableAgentViewportFollow(editor: Editor) {
  const state = getOrCreateViewportState(editor)
  state.followEnabled = false
}

export function focusAgentSelection(editor: Editor) {
  const state = viewportStates.get(editor)
  const selectedIds = [...editor.state.selectedIds]

  if (!state?.active) {
    try {
      editor.zoomToSelection()
    } catch {
      // Viewport focus is best-effort and must never invalidate committed work.
    }
    return
  }

  for (const id of selectedIds) state.generatedNodeIds.add(id)
  if (!state.followEnabled || state.autoFocused) return

  try {
    editor.zoomToSelection()
    state.autoFocused = true
  } catch {
    // Viewport focus is best-effort and must never invalidate committed work.
  }
}

export function jumpToLatestAgentDesign(editor: Editor) {
  const state = viewportStates.get(editor)
  if (!state) return false

  try {
    const focused = selectGeneratedNodes(editor, state)
    if (focused) state.followEnabled = true
    return focused
  } catch {
    return false
  }
}

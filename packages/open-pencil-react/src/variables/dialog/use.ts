import { useState } from "react"

import { useVariables } from "../use"

export type InlineRenameState = {
  draft: string
  editingId: string | null
  cancel: () => void
  commit: () => void
  setDraft: (draft: string) => void
  start: (id: string, value: string) => void
}

function useInlineRename(
  onCommit: (id: string, value: string) => void
): InlineRenameState {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState("")

  function cancel() {
    setEditingId(null)
    setDraft("")
  }

  function commit() {
    if (editingId) {
      onCommit(editingId, draft)
    }
    cancel()
  }

  function start(id: string, value: string) {
    setEditingId(id)
    setDraft(value)
  }

  return { cancel, commit, draft, editingId, setDraft, start }
}

export function useVariablesDialogState() {
  const variables = useVariables()
  const collectionRename = useInlineRename((id, newName) => {
    variables.renameCollection(id, newName)
  })
  const modeRename = useInlineRename((modeId, newName) => {
    variables.renameMode(modeId, newName)
  })

  function startRenameCollection(id: string) {
    const collection = variables.collections.find(
      (candidate) => candidate.id === id
    )
    if (collection) {
      collectionRename.start(id, collection.name)
    }
  }

  function startRenameMode(modeId: string) {
    const mode = variables.activeModes.find(
      (candidate) => candidate.modeId === modeId
    )
    if (mode) {
      modeRename.start(modeId, mode.name)
    }
  }

  return {
    ...variables,
    collectionRename,
    modeRename,
    startRenameCollection,
    startRenameMode,
  }
}

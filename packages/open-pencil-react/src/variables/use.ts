import { useCallback, useEffect, useMemo, useState } from "react"

import type {
  Variable,
  VariableCollection,
  VariableType,
  VariableValue,
} from "@open-pencil/core/scene-graph"

import { useEditor } from "../editor/context"
import { useEditorVersion } from "../editor/store"
import {
  createDefaultVariableCollection,
  createVariableForCollection,
  formatVariableValue,
  parseVariableValue,
  shortVariableName,
} from "./helpers"

export type VariablesState = {
  activeCollection: VariableCollection | null
  activeCollectionId: string
  activeModes: VariableCollection["modes"]
  collections: VariableCollection[]
  editor: ReturnType<typeof useEditor>
  searchTerm: string
  variables: Variable[]
}

export type VariablesActions = {
  addCollection: () => string
  addMode: () => string | undefined
  addVariable: (type?: VariableType) => string | undefined
  duplicateMode: (modeId: string) => string | undefined
  formatModeValue: (variable: Variable, modeId: string) => string
  parseVariableValue: (
    variable: Variable,
    raw: string
  ) => VariableValue | undefined
  removeCollection: (id: string) => void
  removeMode: (modeId: string) => void
  removeVariable: (id: string) => void
  renameCollection: (id: string, newName: string) => void
  renameMode: (modeId: string, newName: string) => void
  renameVariable: (id: string, newName: string) => void
  setActiveCollection: (id: string) => void
  setActiveMode: (modeId: string) => void
  setDefaultMode: (modeId: string) => void
  setSearchTerm: (term: string) => void
  shortName: (variable: Variable) => string
  updateVariableValue: (
    id: string,
    modeId: string,
    value: VariableValue
  ) => void
}

export type UseVariablesReturn = VariablesState &
  VariablesActions & {
    hasCollections: boolean
  }

export function useVariables(): UseVariablesReturn {
  const editor = useEditor()
  const version = useEditorVersion()
  const [searchTerm, setSearchTerm] = useState("")
  const collections = useMemo(() => editor.getCollections(), [editor, version])
  const [activeCollectionId, setActiveCollectionId] = useState(
    collections[0]?.id ?? ""
  )

  useEffect(() => {
    if (
      activeCollectionId &&
      collections.some((col) => col.id === activeCollectionId)
    ) {
      return
    }
    setActiveCollectionId(collections[0]?.id ?? "")
  }, [activeCollectionId, collections])

  const activeCollection = useMemo(
    () => editor.getCollection(activeCollectionId) ?? null,
    [activeCollectionId, editor, version]
  )
  const activeModes = activeCollection?.modes ?? []
  const variables = useMemo(() => {
    if (!activeCollectionId) {
      return []
    }
    const all = editor.getVariablesForCollection(activeCollectionId)
    const term = searchTerm.trim().toLowerCase()
    return term
      ? all.filter((variable) => variable.name.toLowerCase().includes(term))
      : all
  }, [activeCollectionId, editor, searchTerm, version])

  const requestUpdate = useCallback(() => {
    editor.requestRender()
  }, [editor])

  const addCollection = useCallback(() => {
    const collection = createDefaultVariableCollection()
    editor.addCollection(collection)
    setActiveCollectionId(collection.id)
    requestUpdate()
    return collection.id
  }, [editor, requestUpdate])

  const removeCollection = useCallback(
    (id: string) => {
      editor.removeCollection(id)
      const next = editor
        .getCollections()
        .find((collection) => collection.id !== id)
      setActiveCollectionId(next?.id ?? "")
      requestUpdate()
    },
    [editor, requestUpdate]
  )

  const renameCollection = useCallback(
    (id: string, newName: string) => {
      if (!newName.trim()) {
        return
      }
      editor.renameCollection(id, newName.trim())
      requestUpdate()
    },
    [editor, requestUpdate]
  )

  const addMode = useCallback(() => {
    if (!activeCollectionId) {
      return undefined
    }
    const id = editor.addMode(activeCollectionId)
    requestUpdate()
    return id
  }, [activeCollectionId, editor, requestUpdate])

  const removeMode = useCallback(
    (modeId: string) => {
      if (!activeCollectionId) {
        return
      }
      editor.removeMode(activeCollectionId, modeId)
      requestUpdate()
    },
    [activeCollectionId, editor, requestUpdate]
  )

  const renameMode = useCallback(
    (modeId: string, newName: string) => {
      if (!activeCollectionId || !newName.trim()) {
        return
      }
      editor.renameMode(activeCollectionId, modeId, newName.trim())
      requestUpdate()
    },
    [activeCollectionId, editor, requestUpdate]
  )

  const setDefaultMode = useCallback(
    (modeId: string) => {
      if (!activeCollectionId) {
        return
      }
      editor.setDefaultMode(activeCollectionId, modeId)
      requestUpdate()
    },
    [activeCollectionId, editor, requestUpdate]
  )

  const duplicateMode = useCallback(
    (modeId: string) => {
      if (!activeCollectionId) {
        return undefined
      }
      const id = editor.duplicateMode(activeCollectionId, modeId)
      requestUpdate()
      return id
    },
    [activeCollectionId, editor, requestUpdate]
  )

  const setActiveMode = useCallback(
    (modeId: string) => {
      if (!activeCollectionId) {
        return
      }
      editor.setActiveMode(activeCollectionId, modeId)
      requestUpdate()
    },
    [activeCollectionId, editor, requestUpdate]
  )

  const addVariable = useCallback(
    (type: VariableType = "COLOR") => {
      if (!activeCollection) {
        return undefined
      }
      const variable = createVariableForCollection(activeCollection, type)
      editor.addVariable(variable)
      requestUpdate()
      return variable.id
    },
    [activeCollection, editor, requestUpdate]
  )

  const removeVariable = useCallback(
    (id: string) => {
      editor.removeVariable(id)
      requestUpdate()
    },
    [editor, requestUpdate]
  )

  const renameVariable = useCallback(
    (id: string, newName: string) => {
      if (!newName.trim()) {
        return
      }
      editor.renameVariable(id, newName.trim())
      requestUpdate()
    },
    [editor, requestUpdate]
  )

  const updateVariableValue = useCallback(
    (id: string, modeId: string, value: VariableValue) => {
      editor.updateVariableValue(id, modeId, value)
      requestUpdate()
    },
    [editor, requestUpdate]
  )

  return {
    activeCollection,
    activeCollectionId,
    activeModes,
    addCollection,
    addMode,
    addVariable,
    collections,
    duplicateMode,
    editor,
    formatModeValue: (variable, modeId) =>
      formatVariableValue(editor, variable, modeId),
    hasCollections: collections.length > 0,
    parseVariableValue,
    removeCollection,
    removeMode,
    removeVariable,
    renameCollection,
    renameMode,
    renameVariable,
    searchTerm,
    setActiveCollection: setActiveCollectionId,
    setActiveMode,
    setDefaultMode,
    setSearchTerm,
    shortName: shortVariableName,
    updateVariableValue,
    variables,
  }
}

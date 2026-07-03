import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"

import { useEditor, useEditorVersion } from "../../editor"
import { LayerTreeContext, type LayerTreeActions } from "./context"
import {
  applyLayerDrop,
  isInvalidLayerDrop,
  type LayerDragInstruction,
  type LayerDragState,
} from "./drag"
import {
  buildLayerTree,
  collectLayerAncestors,
  flattenLayerTree,
  type LayerNode,
} from "./model"

export type LayerTreeRenderProps = {
  actions: LayerTreeActions
  dragState: LayerDragState
  expanded: readonly string[]
  flatItems: readonly LayerNode[]
  items: readonly LayerNode[]
  selectedIds: ReadonlySet<string>
  treeVersion: number
}

export type LayerTreeRootProps = {
  children: (props: LayerTreeRenderProps) => ReactNode
  indentPerLevel?: number
  onRename?: (id: string, name: string) => void
  onSelect?: (id: string, additive: boolean) => void
  onToggleExpand?: (id: string) => void
  onToggleLock?: (id: string) => void
  onToggleVisibility?: (id: string) => void
}

function isLayerControlTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) {
    return false
  }

  return Boolean(
    target.closest(
      "button,input,textarea,select,[contenteditable='true'],[data-layer-tree-control='true']"
    )
  )
}

export function LayerTreeRoot({
  children,
  indentPerLevel = 16,
  onRename,
  onSelect,
  onToggleExpand,
  onToggleLock,
  onToggleVisibility,
}: LayerTreeRootProps) {
  const editor = useEditor()
  const treeVersion = useEditorVersion()
  const [expanded, setExpanded] = useState<string[]>([])
  const [dragState, setDragState] = useState<LayerDragState>({
    draggingId: null,
    instruction: null,
    instructionTargetId: null,
  })
  const rowRefs = useRef(new Map<string, HTMLElement>())
  const pointerDrag = useRef<{
    dragging: boolean
    pointerId: number
    sourceId: string
    startX: number
    startY: number
  } | null>(null)

  const items = useMemo(() => buildLayerTree(editor), [editor, treeVersion])
  const expandedSet = useMemo(() => new Set(expanded), [expanded])
  const flatItems = useMemo(
    () => flattenLayerTree(items, expandedSet),
    [expandedSet, items]
  )
  const itemById = useMemo(
    () => new Map(flatItems.map((item) => [item.id, item])),
    [flatItems]
  )
  const selectedIds = editor.state.selectedIds

  const expandNode = useCallback((id: string) => {
    setExpanded((current) =>
      current.includes(id) ? current : [...current, id]
    )
  }, [])

  useEffect(() => {
    const toExpand = new Set(expanded)
    for (const id of selectedIds) {
      for (const ancestorId of collectLayerAncestors(editor, id)) {
        toExpand.add(ancestorId)
      }
    }

    if (toExpand.size > expanded.length) {
      setExpanded([...toExpand])
    }

    const first = [...selectedIds][0]
    if (first) {
      requestAnimationFrame(() => {
        rowRefs.current.get(first)?.scrollIntoView({ block: "nearest" })
      })
    }
  }, [editor, expanded, selectedIds])

  const registerRow = useCallback(
    (id: string) => (element: HTMLElement | null) => {
      if (element) {
        rowRefs.current.set(id, element)
      } else {
        rowRefs.current.delete(id)
      }
    },
    []
  )

  const syncCanvasScope = useCallback(
    (nodeId: string) => {
      const node = editor.graph.getNode(nodeId)
      if (!node) {
        return
      }

      let parentId = node.parentId
      while (parentId && parentId !== editor.state.currentPageId) {
        if (editor.graph.isContainer(parentId)) {
          editor.enterContainer(parentId)
          return
        }
        parentId = editor.graph.getNode(parentId)?.parentId ?? null
      }
      editor.state.enteredContainerId = null
    },
    [editor]
  )

  const actions = useMemo<LayerTreeActions>(
    () => ({
      rename(id, name) {
        onRename?.(id, name)
        editor.renameNode(id, name)
      },
      select(id, additive = false) {
        onSelect?.(id, additive)
        if (additive) {
          editor.select([id], true)
          return
        }
        editor.select([id])
        syncCanvasScope(id)
      },
      toggleExpand(id) {
        onToggleExpand?.(id)
        setExpanded((current) =>
          current.includes(id)
            ? current.filter((expandedId) => expandedId !== id)
            : [...current, id]
        )
      },
      toggleLock(id) {
        onToggleLock?.(id)
        editor.toggleNodeLock(id)
      },
      toggleVisibility(id) {
        onToggleVisibility?.(id)
        editor.toggleNodeVisibility(id)
      },
    }),
    [
      editor,
      onRename,
      onSelect,
      onToggleExpand,
      onToggleLock,
      onToggleVisibility,
      syncCanvasScope,
    ]
  )

  const resolveDragTarget = useCallback(
    (clientX: number, clientY: number) => {
      const element = document
        .elementFromPoint(clientX, clientY)
        ?.closest<HTMLElement>("[data-layer-node-id]")
      const targetId = element?.dataset.layerNodeId ?? null
      const sourceId = pointerDrag.current?.sourceId ?? null
      if (
        !targetId ||
        !sourceId ||
        isInvalidLayerDrop(editor, sourceId, targetId)
      ) {
        return { instruction: null, targetId: null }
      }

      const target = itemById.get(targetId)
      if (!target) {
        return { instruction: null, targetId: null }
      }

      if (!element) {
        return { instruction: null, targetId: null }
      }

      const rect = element.getBoundingClientRect()
      const localY = clientY - rect.top
      const canMakeChild = editor.graph.isContainer(targetId)
      let instruction: LayerDragInstruction

      if (canMakeChild && clientX > rect.left + target.level * indentPerLevel) {
        instruction = "make-child"
      } else if (localY < rect.height / 2) {
        instruction = "reorder-above"
      } else {
        instruction = "reorder-below"
      }

      return { instruction, targetId }
    },
    [editor, indentPerLevel, itemById]
  )

  const clearDrag = useCallback(() => {
    pointerDrag.current = null
    setDragState({
      draggingId: null,
      instruction: null,
      instructionTargetId: null,
    })
  }, [])

  const startDrag = useCallback(
    (id: string, event: React.PointerEvent<HTMLElement>) => {
      if (event.button !== 0 || isLayerControlTarget(event.target)) {
        return
      }

      pointerDrag.current = {
        dragging: false,
        pointerId: event.pointerId,
        sourceId: id,
        startX: event.clientX,
        startY: event.clientY,
      }

      function handlePointerMove(moveEvent: PointerEvent) {
        const active = pointerDrag.current
        if (!active || active.pointerId !== moveEvent.pointerId) {
          return
        }

        const distance = Math.hypot(
          moveEvent.clientX - active.startX,
          moveEvent.clientY - active.startY
        )
        if (!active.dragging && distance < 4) {
          return
        }

        active.dragging = true
        const { instruction, targetId } = resolveDragTarget(
          moveEvent.clientX,
          moveEvent.clientY
        )
        setDragState({
          draggingId: active.sourceId,
          instruction,
          instructionTargetId: targetId,
        })
        moveEvent.preventDefault()
      }

      function handlePointerUp(upEvent: PointerEvent) {
        const active = pointerDrag.current
        window.removeEventListener("pointermove", handlePointerMove)
        window.removeEventListener("pointerup", handlePointerUp)
        window.removeEventListener("pointercancel", handlePointerUp)

        if (!active || active.pointerId !== upEvent.pointerId) {
          clearDrag()
          return
        }

        const { instruction, targetId } = resolveDragTarget(
          upEvent.clientX,
          upEvent.clientY
        )
        if (active.dragging && instruction && targetId) {
          const applied = applyLayerDrop(editor, {
            instruction,
            sourceId: active.sourceId,
            targetId,
          })
          if (applied && instruction === "make-child") {
            expandNode(targetId)
          }
        }

        clearDrag()
      }

      window.addEventListener("pointermove", handlePointerMove)
      window.addEventListener("pointerup", handlePointerUp)
      window.addEventListener("pointercancel", handlePointerUp)
    },
    [clearDrag, editor, expandNode, resolveDragTarget]
  )

  const value = useMemo(
    () => ({
      actions,
      draggingId: dragState.draggingId,
      dragState,
      editor,
      expanded,
      flatItems,
      indentPerLevel,
      instruction: dragState.instruction,
      instructionTargetId: dragState.instructionTargetId,
      items,
      registerRow,
      selectedIds,
      startDrag,
      treeVersion,
    }),
    [
      actions,
      dragState,
      editor,
      expanded,
      flatItems,
      indentPerLevel,
      items,
      registerRow,
      selectedIds,
      startDrag,
      treeVersion,
    ]
  )

  return (
    <LayerTreeContext.Provider value={value}>
      {children({
        actions,
        dragState,
        expanded,
        flatItems,
        items,
        selectedIds,
        treeVersion,
      })}
    </LayerTreeContext.Provider>
  )
}

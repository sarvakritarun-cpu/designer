import { useMemo } from "react"

import { useMenuMessages } from "../../i18n"
import { useEditor } from "../context"
import { useSelectionState } from "../selection-state"
import { useEditorCommands } from "../commands"
import { buildEditMenu, buildObjectMenu, buildViewMenu } from "./builders"
import { buildCanvasContextMenu } from "./canvas"

export function useMenuModel() {
  const editor = useEditor()
  const {
    menuItem: commandMenuItem,
    moveSelectionToPage,
    otherPages,
  } = useEditorCommands()
  const selection = useSelectionState()
  const t = useMenuMessages()

  const editMenu = useMemo(
    () => buildEditMenu(commandMenuItem),
    [commandMenuItem]
  )
  const viewMenu = useMemo(
    () => buildViewMenu(commandMenuItem),
    [commandMenuItem]
  )
  const objectMenu = useMemo(
    () => buildObjectMenu(commandMenuItem),
    [commandMenuItem]
  )
  const arrangeMenu = useMemo(
    () => [commandMenuItem("selection.wrapInAutoLayout")],
    [commandMenuItem]
  )
  const appMenu = useMemo(
    () => [
      { label: t.edit, items: editMenu },
      { label: t.view, items: viewMenu },
      { label: t.object, items: objectMenu },
      { label: t.arrange, items: arrangeMenu },
    ],
    [arrangeMenu, editMenu, objectMenu, t, viewMenu]
  )
  const canvasMenu = useMemo(
    () =>
      buildCanvasContextMenu({
        commandMenuItem,
        moveSelectionToPage,
        otherPages,
        selection,
        t,
      }),
    [commandMenuItem, moveSelectionToPage, otherPages, selection, t]
  )
  const selectedNode = editor.getSelectedNode()
  const selectionLabelMenu = {
    visibility: (selectedNode?.visible ?? true) ? t.hide : t.show,
    lock: (selectedNode?.locked ?? false) ? t.unlock : t.lock,
  }

  return {
    appMenu,
    canvasMenu,
    selectionLabelMenu,
  }
}

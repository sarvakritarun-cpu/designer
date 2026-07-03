import type { EditorCommandMapOptions } from "./context"
import type { EditorCommand, EditorCommandId } from "./types"

type SelectionCommandId = Extract<EditorCommandId, `selection.${string}`>

export function createSelectionCommands({
  capabilities,
  editor,
  messages: t,
  moveSelectionToPage,
  otherPages,
  selection,
}: EditorCommandMapOptions): Record<SelectionCommandId, EditorCommand> {
  return {
    "selection.selectAll": {
      id: "selection.selectAll",
      label: t.selectAll,
      enabled: capabilities.canSelectAll,
      run: () => editor.selectAll(),
    },
    "selection.duplicate": {
      id: "selection.duplicate",
      label: t.duplicate,
      enabled: capabilities.canDuplicate,
      run: () => editor.duplicateSelected(),
    },
    "selection.delete": {
      id: "selection.delete",
      label: t.delete,
      enabled: capabilities.canDelete,
      run: () => editor.deleteSelected(),
    },
    "selection.group": {
      id: "selection.group",
      label: t.groupSelection,
      enabled: capabilities.canGroup,
      run: () => editor.groupSelected(),
    },
    "selection.frameSelection": {
      id: "selection.frameSelection",
      label: t.frameSelection,
      enabled: capabilities.canFrameSelection,
      run: () => editor.frameSelection(),
    },
    "selection.ungroup": {
      id: "selection.ungroup",
      label: t.ungroup,
      enabled: capabilities.canUngroup,
      run: () => editor.ungroupSelected(),
    },
    "selection.createComponent": {
      id: "selection.createComponent",
      label: t.createComponent,
      enabled: capabilities.canCreateComponent,
      run: () => editor.createComponentFromSelection(),
    },
    "selection.createComponentSet": {
      id: "selection.createComponentSet",
      label: t.createComponentSet,
      enabled: capabilities.canCreateComponentSet,
      run: () => editor.createComponentSetFromComponents(),
    },
    "selection.createInstance": {
      id: "selection.createInstance",
      label: t.createInstance,
      enabled: capabilities.canCreateInstance,
      run: () => {
        if (selection.selectedNode?.type === "COMPONENT") {
          editor.createInstanceFromComponent(selection.selectedNode.id)
        }
      },
    },
    "selection.detachInstance": {
      id: "selection.detachInstance",
      label: t.detachInstance,
      enabled: capabilities.canDetachInstance,
      run: () => editor.detachInstance(),
    },
    "selection.goToMainComponent": {
      id: "selection.goToMainComponent",
      label: t.goToMainComponent,
      enabled: capabilities.canGoToMainComponent,
      run: () => editor.goToMainComponent(),
    },
    "selection.wrapInAutoLayout": {
      id: "selection.wrapInAutoLayout",
      label: t.addAutoLayout,
      enabled: capabilities.canWrapInAutoLayout,
      run: () => editor.wrapInAutoLayout(),
    },
    "selection.bringToFront": {
      id: "selection.bringToFront",
      label: t.bringToFront,
      enabled: capabilities.canBringToFront,
      run: () => editor.bringToFront(),
    },
    "selection.sendToBack": {
      id: "selection.sendToBack",
      label: t.sendToBack,
      enabled: capabilities.canSendToBack,
      run: () => editor.sendToBack(),
    },
    "selection.toggleVisibility": {
      id: "selection.toggleVisibility",
      label: t.showHide,
      enabled: capabilities.canToggleVisibility,
      run: () => editor.toggleVisibility(),
    },
    "selection.toggleLock": {
      id: "selection.toggleLock",
      label: t.lockUnlock,
      enabled: capabilities.canToggleLock,
      run: () => editor.toggleLock(),
    },
    "selection.flipHorizontal": {
      id: "selection.flipHorizontal",
      label: t.flipHorizontal,
      enabled: capabilities.canFlip,
      run: () => editor.flipNodes([...selection.selectedIds], "horizontal"),
    },
    "selection.flipVertical": {
      id: "selection.flipVertical",
      label: t.flipVertical,
      enabled: capabilities.canFlip,
      run: () => editor.flipNodes([...selection.selectedIds], "vertical"),
    },
    "selection.booleanUnion": {
      id: "selection.booleanUnion",
      label: t.unionSelection,
      enabled: capabilities.canBooleanOperation,
      run: () => editor.booleanOperationSelected("UNION"),
    },
    "selection.booleanSubtract": {
      id: "selection.booleanSubtract",
      label: t.subtractSelection,
      enabled: capabilities.canBooleanOperation,
      run: () => editor.booleanOperationSelected("SUBTRACT"),
    },
    "selection.booleanIntersect": {
      id: "selection.booleanIntersect",
      label: t.intersectSelection,
      enabled: capabilities.canBooleanOperation,
      run: () => editor.booleanOperationSelected("INTERSECT"),
    },
    "selection.booleanExclude": {
      id: "selection.booleanExclude",
      label: t.excludeSelection,
      enabled: capabilities.canBooleanOperation,
      run: () => editor.booleanOperationSelected("EXCLUDE"),
    },
    "selection.flatten": {
      id: "selection.flatten",
      label: t.flattenSelection,
      enabled: capabilities.canFlatten,
      run: () => editor.flattenSelected(),
    },
    "selection.outlineText": {
      id: "selection.outlineText",
      label: t.outlineText,
      enabled: capabilities.canOutlineText,
      run: () => editor.outlineTextSelected(),
    },
    "selection.outlineStroke": {
      id: "selection.outlineStroke",
      label: t.outlineStroke,
      enabled: capabilities.canOutlineStroke,
      run: () => editor.outlineStrokeSelected(),
    },
    "selection.moveToPage": {
      id: "selection.moveToPage",
      label: t.moveToPage,
      enabled: capabilities.canMoveToPage,
      run: () => {
        const pageId = otherPages[0]?.id
        if (pageId) {
          moveSelectionToPage(pageId)
        }
      },
    },
  }
}

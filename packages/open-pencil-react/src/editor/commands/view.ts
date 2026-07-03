import type { EditorCommandMapOptions } from "./context"
import type { EditorCommand } from "./types"

type ViewCommandId = "view.zoom100" | "view.zoomFit" | "view.zoomSelection"

export function createViewCommands({
  capabilities,
  editor,
  messages: t,
}: EditorCommandMapOptions): Record<ViewCommandId, EditorCommand> {
  return {
    "view.zoom100": {
      id: "view.zoom100",
      label: t.zoomTo100,
      enabled: true,
      run: () => editor.zoomTo100(),
    },
    "view.zoomFit": {
      id: "view.zoomFit",
      label: t.zoomToFit,
      enabled: true,
      run: () => editor.zoomToFit(),
    },
    "view.zoomSelection": {
      id: "view.zoomSelection",
      label: t.zoomToSelection,
      enabled: capabilities.canZoomToSelection,
      run: () => editor.zoomToSelection(),
    },
  }
}

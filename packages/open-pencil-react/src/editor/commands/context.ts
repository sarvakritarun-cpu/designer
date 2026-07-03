import type { Editor } from "@open-pencil/core/editor"

import type { CommandMessages } from "../../i18n"
import type { SelectionCapabilities } from "../selection-capabilities"
import type { SelectionState } from "../selection-state"

export type EditorCommandMapOptions = {
  capabilities: SelectionCapabilities
  editor: Editor
  messages: CommandMessages
  moveSelectionToPage: (pageId: string) => void
  otherPages: Array<{ id: string; name: string }>
  selection: SelectionState
}

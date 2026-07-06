import { EditorExportPanel } from "../../export/EditorExportPanel"
import { InspectorDisclosure } from "../InspectorDisclosure"

export function ExportSection() {
  return (
    <InspectorDisclosure kind="export" testId="inspector-export" title="Export">
      <EditorExportPanel />
    </InspectorDisclosure>
  )
}

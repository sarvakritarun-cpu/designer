import { getToolActivityPresentation } from "./tool-activity"

export function getToolProgressLabel(
  toolName: string,
  complete: boolean,
  args?: unknown
) {
  const presentation = getToolActivityPresentation(toolName, args)
  return complete ? presentation.completeLabel : presentation.runningLabel
}

import type { ToolName } from "./schemas"

export type RegisteredToolSummary = {
  mutates: boolean
  name: ToolName
}

export function createRegisteredToolSummary(
  name: ToolName,
  mutates = false
): RegisteredToolSummary {
  return { mutates, name }
}

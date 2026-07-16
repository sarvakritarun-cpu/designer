const TOOL_LABELS: Array<[RegExp, string, string]> = [
  [/server_info/i, "Connecting to the canvas", "Connected to the canvas"],
  [
    /describe_(scene|selection)/i,
    "Reading the current design",
    "Read the current design",
  ],
  [/search|icon/i, "Finding visual elements", "Found visual elements"],
  [
    /render_design|batch_update|apply|create|update/i,
    "Applying design changes",
    "Applied design changes",
  ],
  [
    /export_image|preview|render_preview/i,
    "Reviewing the result",
    "Reviewed the result",
  ],
]

function humanizeToolName(toolName: string) {
  const name = toolName.split("__").at(-1) ?? toolName
  return name
    .replace(/[_-]+/g, " ")
    .replace(/^./, (letter) => letter.toUpperCase())
}

export function getToolProgressLabel(toolName: string, complete: boolean) {
  const match = TOOL_LABELS.find(([pattern]) => pattern.test(toolName))
  if (match) {
    return complete ? match[2] : match[1]
  }

  const readableName = humanizeToolName(toolName)
  return complete ? `Finished ${readableName}` : `Running ${readableName}`
}

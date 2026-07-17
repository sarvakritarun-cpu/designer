const SENSITIVE_TOOL_INPUT_KEY =
  /authorization|credential|password|secret|token|api[-_]?key/i
const MAX_TOOL_INPUT_DEPTH = 3
const MAX_TOOL_INPUT_KEYS = 12
const MAX_TOOL_INPUT_ITEMS = 8
const MAX_TOOL_INPUT_STRING_LENGTH = 240
const MAX_TOOL_INPUT_SUMMARY_LENGTH = 1_600

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isLargeOpaquePayload(value: string) {
  const trimmed = value.trim()
  return (
    trimmed.startsWith("data:") ||
    trimmed.startsWith("<svg") ||
    (trimmed.length > 512 && /^[A-Za-z0-9+/=\r\n]+$/.test(trimmed))
  )
}

function summarizeToolInputValue(value: unknown, depth = 0): unknown {
  if (
    value === null ||
    typeof value === "boolean" ||
    typeof value === "number"
  ) {
    return value
  }

  if (typeof value === "string") {
    if (isLargeOpaquePayload(value)) {
      return `[large payload omitted: ${value.length} characters]`
    }

    if (value.length > MAX_TOOL_INPUT_STRING_LENGTH) {
      return `${value.slice(0, MAX_TOOL_INPUT_STRING_LENGTH)}… [${value.length} characters]`
    }

    return value
  }

  if (typeof value === "undefined") {
    return "[undefined]"
  }

  if (typeof value !== "object") {
    return String(value)
  }

  if (depth >= MAX_TOOL_INPUT_DEPTH) {
    return "[nested value omitted]"
  }

  if (Array.isArray(value)) {
    const items = value
      .slice(0, MAX_TOOL_INPUT_ITEMS)
      .map((item) => summarizeToolInputValue(item, depth + 1))

    if (value.length > MAX_TOOL_INPUT_ITEMS) {
      items.push(`[${value.length - MAX_TOOL_INPUT_ITEMS} more items]`)
    }

    return items
  }

  if (!isRecord(value)) {
    return String(value)
  }

  const entries = Object.entries(value)
  const summarized: Record<string, unknown> = {}

  for (const [key, entryValue] of entries.slice(0, MAX_TOOL_INPUT_KEYS)) {
    summarized[key] = SENSITIVE_TOOL_INPUT_KEY.test(key)
      ? "[redacted]"
      : summarizeToolInputValue(entryValue, depth + 1)
  }

  if (entries.length > MAX_TOOL_INPUT_KEYS) {
    summarized._omitted = `${entries.length - MAX_TOOL_INPUT_KEYS} more fields`
  }

  return summarized
}

export function formatToolInputSummary(value: unknown) {
  try {
    const summary =
      JSON.stringify(summarizeToolInputValue(value), null, 2) ??
      "[tool input is empty]"
    if (summary.length <= MAX_TOOL_INPUT_SUMMARY_LENGTH) {
      return summary
    }

    return `${summary.slice(0, MAX_TOOL_INPUT_SUMMARY_LENGTH)}\n… [summary truncated]`
  } catch {
    return "[tool input could not be displayed]"
  }
}

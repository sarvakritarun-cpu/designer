import { colorToHexRaw, parseColor } from "@open-pencil/core/color"
import { BLACK } from "@open-pencil/core/constants"
import type { Editor } from "@open-pencil/core/editor"
import { randomHex } from "@open-pencil/core/random"
import type {
  Variable,
  VariableCollection,
  VariableType,
  VariableValue,
} from "@open-pencil/core/scene-graph"

export function createDefaultVariableCollection(
  name = "New collection"
): VariableCollection {
  return {
    defaultModeId: "default",
    id: `col:${randomHex(8)}`,
    modes: [{ modeId: "default", name: "Mode 1" }],
    name,
    variableIds: [],
  }
}

export function defaultVariableValue(type: VariableType): VariableValue {
  if (type === "COLOR") {
    return { ...BLACK }
  }
  if (type === "FLOAT") {
    return 0
  }
  if (type === "BOOLEAN") {
    return false
  }
  return ""
}

export function defaultVariableName(type: VariableType): string {
  if (type === "COLOR") {
    return "New color"
  }
  if (type === "FLOAT") {
    return "New number"
  }
  if (type === "BOOLEAN") {
    return "New boolean"
  }
  return "New text"
}

export function createVariableForCollection(
  collection: VariableCollection,
  type: VariableType,
  name = defaultVariableName(type)
): Variable {
  return {
    collectionId: collection.id,
    description: "",
    hiddenFromPublishing: false,
    id: `var:${randomHex(8)}`,
    name,
    type,
    valuesByMode: Object.fromEntries(
      collection.modes.map((mode) => [mode.modeId, defaultVariableValue(type)])
    ),
  }
}

export function formatVariableValue(
  editor: Editor,
  variable: Variable,
  modeId: string
): string {
  const value = variable.valuesByMode[modeId]
  if (value && typeof value === "object" && "r" in value) {
    return colorToHexRaw(value)
  }
  if (value && typeof value === "object" && "aliasId" in value) {
    const aliased = editor.getVariable(value.aliasId)
    return aliased ? `-> ${aliased.name}` : "-> ?"
  }
  return String(value ?? "")
}

export function parseVariableValue(
  variable: Variable,
  raw: string
): VariableValue | undefined {
  if (variable.type === "COLOR") {
    try {
      return parseColor(raw.startsWith("#") ? raw : `#${raw}`)
    } catch {
      return undefined
    }
  }
  if (variable.type === "FLOAT") {
    const value = Number.parseFloat(raw)
    return Number.isNaN(value) ? undefined : value
  }
  if (variable.type === "BOOLEAN") {
    return raw.toLowerCase() === "true"
  }
  return raw
}

export function shortVariableName(variable: Variable): string {
  const parts = variable.name.split("/")
  return parts[parts.length - 1] ?? variable.name
}

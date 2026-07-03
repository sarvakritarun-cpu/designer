import type { SceneNode } from "@open-pencil/core/scene-graph"

export const MIXED: unique symbol = Symbol("open-pencil-react.mixed")

export type MixedValue<T> = T | typeof MIXED

export function isMixed(value: unknown): value is typeof MIXED {
  return value === MIXED
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}

export function areNodeValuesEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) {
    return true
  }

  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
      return false
    }

    return a.every((item, index) => areNodeValuesEqual(item, b[index]))
  }

  if (isRecord(a) || isRecord(b)) {
    if (!isRecord(a) || !isRecord(b)) {
      return false
    }

    const aKeys = Object.keys(a)
    const bKeys = Object.keys(b)
    if (aKeys.length !== bKeys.length) {
      return false
    }

    return aKeys.every((key) => areNodeValuesEqual(a[key], b[key]))
  }

  return false
}

export function mergedNodeValue<K extends keyof SceneNode>(
  nodes: readonly SceneNode[],
  key: K
): MixedValue<SceneNode[K]> {
  if (nodes.length === 0) {
    return MIXED
  }

  const first = nodes[0][key]
  for (const node of nodes.slice(1)) {
    if (!areNodeValuesEqual(first, node[key])) {
      return MIXED
    }
  }

  return first
}

export function isNodeArrayMixed<K extends keyof SceneNode>(
  nodes: readonly SceneNode[],
  key: K
): boolean {
  return isMixed(mergedNodeValue(nodes, key))
}

export function coerceMixedNumber(value: MixedValue<number>): number | null {
  return isMixed(value) ? null : value
}

export function coerceMixedBoolean(value: MixedValue<boolean>): boolean | null {
  return isMixed(value) ? null : value
}

import { act, renderHook } from "@testing-library/react"
import type { ReactNode } from "react"
import { describe, expect, it } from "vitest"

import { createEditor } from "@open-pencil/core/editor"

import { OpenPencilProvider } from "../editor"
import { useVariables } from "./use"

function wrapper(editor: ReturnType<typeof createEditor>) {
  return function TestWrapper({ children }: { children: ReactNode }) {
    return <OpenPencilProvider editor={editor}>{children}</OpenPencilProvider>
  }
}

describe("useVariables", () => {
  it("creates collections, modes, and variables with mode defaults", () => {
    const editor = createEditor()
    const { result } = renderHook(() => useVariables(), {
      wrapper: wrapper(editor),
    })

    act(() => {
      result.current.addCollection()
    })
    act(() => {
      result.current.addMode()
    })
    act(() => {
      result.current.addVariable("COLOR")
    })

    expect(result.current.collections).toHaveLength(1)
    expect(result.current.activeModes.length).toBeGreaterThanOrEqual(2)
    expect(result.current.variables[0]?.type).toBe("COLOR")
    expect(
      Object.keys(result.current.variables[0]?.valuesByMode ?? {})
    ).toHaveLength(result.current.activeModes.length)
  })

  it("filters variables and parses values", () => {
    const editor = createEditor()
    const { result } = renderHook(() => useVariables(), {
      wrapper: wrapper(editor),
    })

    act(() => {
      result.current.addCollection()
    })
    act(() => {
      result.current.addVariable("FLOAT")
    })
    const variable = result.current.variables[0]

    act(() => {
      result.current.renameVariable(variable.id, "Spacing/Base")
      result.current.setSearchTerm("spacing")
    })

    expect(result.current.variables).toHaveLength(1)
    expect(result.current.shortName(result.current.variables[0])).toBe("Base")
    expect(
      result.current.parseVariableValue(result.current.variables[0], "12.5")
    ).toBe(12.5)
  })

  it("renames and removes active collections", () => {
    const editor = createEditor()
    const { result } = renderHook(() => useVariables(), {
      wrapper: wrapper(editor),
    })

    act(() => {
      result.current.addCollection()
    })
    const id = result.current.activeCollectionId

    act(() => {
      result.current.renameCollection(id, "Design tokens")
    })
    expect(editor.getCollection(id)?.name).toBe("Design tokens")

    act(() => {
      result.current.removeCollection(id)
    })
    expect(editor.getCollection(id)).toBeUndefined()
  })
})

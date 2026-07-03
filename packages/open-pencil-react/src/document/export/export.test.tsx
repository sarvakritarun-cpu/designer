import { act, renderHook } from "@testing-library/react"
import type { ReactNode } from "react"
import { describe, expect, it } from "vitest"

import { createEditor } from "@open-pencil/core/editor"
import type { SceneNode } from "@open-pencil/core/scene-graph"

import { OpenPencilProvider } from "../../editor"
import { useExport } from "./use"
import type { ExportSetting } from "./helpers"

type ExportNode = SceneNode & { exportSettings?: ExportSetting[] }

function wrapper(editor: ReturnType<typeof createEditor>) {
  return function TestWrapper({ children }: { children: ReactNode }) {
    return <OpenPencilProvider editor={editor}>{children}</OpenPencilProvider>
  }
}

function exportSettings(node: SceneNode | undefined) {
  return (node as ExportNode | undefined)?.exportSettings ?? []
}

describe("useExport", () => {
  it("targets current page without selection and selected ids with selection", () => {
    const editor = createEditor()
    const rectId = editor.createShape("RECTANGLE", 0, 0, 100, 80)
    const { result, rerender } = renderHook(() => useExport(), {
      wrapper: wrapper(editor),
    })

    expect(result.current.activeTarget).toBe("page")
    expect(result.current.targetIds).toEqual([editor.state.currentPageId])

    act(() => editor.select([rectId]))
    rerender()

    expect(result.current.activeTarget).toBe("selection")
    expect(result.current.targetIds).toEqual([rectId])
  })

  it("adds, doubles, clamps, and removes export settings", () => {
    const editor = createEditor()
    const rectId = editor.createShape("RECTANGLE", 0, 0, 100, 80)
    editor.select([rectId])
    const { result } = renderHook(() => useExport(), {
      wrapper: wrapper(editor),
    })

    act(() => result.current.addSetting())
    expect(exportSettings(editor.getNode(rectId))).toEqual([
      { format: "png", scale: 1 },
    ])

    act(() => result.current.addSetting())
    expect(exportSettings(editor.getNode(rectId))[1]).toEqual({
      format: "png",
      scale: 2,
    })

    act(() => result.current.updateScale(1, 99999))
    expect(exportSettings(editor.getNode(rectId))[1]?.scale).toBe(1024)

    act(() => result.current.removeSetting(0))
    expect(exportSettings(editor.getNode(rectId))).toHaveLength(1)
  })

  it("updates all selected targets and syncs plugin data", () => {
    const editor = createEditor()
    const firstId = editor.createShape("RECTANGLE", 0, 0, 100, 80)
    const secondId = editor.createShape("RECTANGLE", 120, 0, 100, 80)
    editor.select([firstId, secondId])
    const { result } = renderHook(() => useExport(), {
      wrapper: wrapper(editor),
    })

    act(() => result.current.addSetting())
    act(() => result.current.updateFormat(0, "svg"))

    for (const id of [firstId, secondId]) {
      const node = editor.getNode(id)
      expect(exportSettings(node)).toEqual([{ format: "svg", scale: 1 }])
      expect(
        node?.pluginData.find(
          (entry) =>
            entry.pluginId === "open-pencil" && entry.key === "exportSettings"
        )?.value
      ).toBe(JSON.stringify([{ format: "svg", scale: 1 }]))
    }

    act(() => result.current.removeSetting(0))
    expect(
      editor
        .getNode(firstId)
        ?.pluginData.some(
          (entry) =>
            entry.pluginId === "open-pencil" && entry.key === "exportSettings"
        )
    ).toBe(false)
  })

  it("detects mixed export settings", () => {
    const editor = createEditor()
    const firstId = editor.createShape("RECTANGLE", 0, 0, 100, 80)
    const secondId = editor.createShape("RECTANGLE", 120, 0, 100, 80)
    editor.updateNode(firstId, {
      exportSettings: [{ format: "png", scale: 1 }],
    } as Partial<SceneNode>)
    editor.updateNode(secondId, {
      exportSettings: [{ format: "svg", scale: 1 }],
    } as Partial<SceneNode>)
    editor.select([firstId, secondId])

    const { result } = renderHook(() => useExport(), {
      wrapper: wrapper(editor),
    })

    expect(result.current.mixed).toBe(true)
  })
})

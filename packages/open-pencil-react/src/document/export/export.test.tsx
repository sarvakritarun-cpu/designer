import { act, renderHook } from "@testing-library/react"
import type { ReactNode } from "react"
import { describe, expect, it, vi } from "vitest"

import { createEditor } from "@open-pencil/core/editor"
import { IORegistry } from "@open-pencil/core/io"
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

  it("exports configured page settings as a local browser download", async () => {
    const exportContent = vi
      .spyOn(IORegistry.prototype, "exportContent")
      .mockResolvedValue({
        data: Uint8Array.of(1, 2, 3),
        extension: "png",
        format: "png",
        mimeType: "image/png",
      })
    const createObjectURL = vi.fn(() => "blob:export")
    const revokeObjectURL = vi.fn()
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL,
      revokeObjectURL,
    })
    let downloadedName = ""
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(function (this: HTMLAnchorElement) {
        downloadedName = this.download
      })

    try {
      const editor = createEditor()
      editor.state.documentName = "School / Admissions"
      editor.createShape("RECTANGLE", 0, 0, 100, 80)
      const { result } = renderHook(() => useExport(), {
        wrapper: wrapper(editor),
      })

      act(() => result.current.addSetting())
      await act(async () => result.current.exportActive())

      expect(exportContent).toHaveBeenCalledWith(
        "png",
        expect.objectContaining({
          graph: editor.graph,
          target: {
            pageId: editor.state.currentPageId,
            scope: "page",
          },
        }),
        { scale: 1 },
        undefined
      )
      expect(createObjectURL).toHaveBeenCalledWith(expect.any(Blob))
      expect(downloadedName).toBe("Page 1.png")
      expect(click).toHaveBeenCalledTimes(1)
      expect(result.current.exportError).toBeNull()
    } finally {
      exportContent.mockRestore()
      click.mockRestore()
      vi.unstubAllGlobals()
    }
  })

  it("exports each selected frame as a separate, uniquely named download", async () => {
    const exportContent = vi
      .spyOn(IORegistry.prototype, "exportContent")
      .mockResolvedValue({
        data: Uint8Array.of(1, 2, 3),
        extension: "png",
        format: "png",
        mimeType: "image/png",
      })
    const createObjectURL = vi.fn(() => "blob:export")
    const revokeObjectURL = vi.fn()
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL,
      revokeObjectURL,
    })
    const downloadedNames: string[] = []
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(function (this: HTMLAnchorElement) {
        downloadedNames.push(this.download)
      })

    try {
      const editor = createEditor()
      const names = ["Homepage", "Product", "Product", "Product-2", "."]
      const frameIds = names.map((name, index) => {
        const id = editor.createShape("FRAME", index * 120, 0, 100, 80)
        editor.updateNode(id, { name })
        return id
      })
      editor.select(frameIds)
      const { result } = renderHook(() => useExport(), {
        wrapper: wrapper(editor),
      })

      act(() => result.current.addSetting())
      await act(async () => result.current.exportActive())

      expect(exportContent).toHaveBeenCalledTimes(5)
      expect(
        exportContent.mock.calls.map(([, request]) => request.target)
      ).toEqual(
        frameIds.map((nodeId) => ({
          nodeIds: [nodeId],
          scope: "selection",
        }))
      )
      expect(downloadedNames).toEqual([
        "Homepage.png",
        "Product.png",
        "Product-2.png",
        "Product-2-2.png",
        "design.png",
      ])
      expect(result.current.exportError).toBeNull()
    } finally {
      exportContent.mockRestore()
      click.mockRestore()
      vi.unstubAllGlobals()
    }
  })

  it("surfaces export failures without leaving the action busy", async () => {
    const exportContent = vi
      .spyOn(IORegistry.prototype, "exportContent")
      .mockRejectedValue(new Error("Renderer unavailable"))

    try {
      const editor = createEditor()
      editor.createShape("RECTANGLE", 0, 0, 100, 80)
      const { result } = renderHook(() => useExport(), {
        wrapper: wrapper(editor),
      })

      act(() => result.current.addSetting())
      await act(async () => result.current.exportActive())

      expect(result.current.exportError).toBe("Renderer unavailable")
      expect(result.current.isExporting).toBe(false)
    } finally {
      exportContent.mockRestore()
    }
  })
})

import { renderHook } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { createEditor } from "@open-pencil/core/editor"

import { OpenPencilProvider } from "../../editor"
import { usePageList } from "./usePageList"

describe("usePageList", () => {
  it("returns pages and page actions", () => {
    const editor = createEditor()
    const { result } = renderHook(() => usePageList(), {
      wrapper: ({ children }) => (
        <OpenPencilProvider editor={editor}>{children}</OpenPencilProvider>
      ),
    })

    const pageId = result.current.addPage("Second page")
    result.current.renamePage(pageId, "Renamed page")

    expect(editor.graph.getNode(pageId)?.name).toBe("Renamed page")
  })
})

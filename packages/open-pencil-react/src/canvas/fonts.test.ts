import type { Editor } from "@open-pencil/core/editor"
import { beforeEach, describe, expect, it, vi } from "vitest"

const fontMocks = vi.hoisted(() => ({
  loadFont: vi.fn(),
  markLoaded: vi.fn(),
}))

vi.mock("@open-pencil/core/text", () => ({
  fontManager: fontMocks,
}))

import { hydrateDocumentFonts } from "./fonts"

function editorWithFontResults(results: Array<Array<[string, string]>>) {
  return {
    graph: {
      getPages: vi.fn(() => [{ id: "page:1" }, { id: "page:2" }]),
    },
    loadFontsForNodes: vi
      .fn()
      .mockImplementation(() => Promise.resolve(results.shift() ?? [])),
    state: { currentPageId: "page:1" },
  } as unknown as Editor
}

describe("hydrateDocumentFonts", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("loads every font used by every page", async () => {
    const editor = editorWithFontResults([[]])

    await expect(hydrateDocumentFonts(editor)).resolves.toEqual([])
    expect(editor.loadFontsForNodes).toHaveBeenCalledWith(["page:1", "page:2"])
  })

  it("registers a style-matched Inter fallback and recomputes layout", async () => {
    const fallback = Uint8Array.of(1, 2, 3).buffer
    fontMocks.loadFont.mockResolvedValue(fallback)
    const editor = editorWithFontResults([
      [
        ["Missing Serif", "Bold"],
        ["Missing Serif", "Bold"],
      ],
      [],
    ])

    await expect(hydrateDocumentFonts(editor)).resolves.toEqual([
      { family: "Missing Serif", style: "Bold" },
    ])
    expect(fontMocks.loadFont).toHaveBeenCalledWith("Inter", "Bold")
    expect(fontMocks.markLoaded).toHaveBeenCalledWith(
      "Missing Serif",
      "Bold",
      fallback
    )
    expect(editor.loadFontsForNodes).toHaveBeenCalledTimes(2)
  })

  it("uses Inter Regular when the requested fallback style is unavailable", async () => {
    const regular = Uint8Array.of(4, 5, 6).buffer
    fontMocks.loadFont
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(regular)
    const editor = editorWithFontResults([
      [["Missing Serif", "Black Italic"]],
      [],
    ])

    await hydrateDocumentFonts(editor)

    expect(fontMocks.loadFont).toHaveBeenNthCalledWith(
      1,
      "Inter",
      "Black Italic"
    )
    expect(fontMocks.loadFont).toHaveBeenNthCalledWith(2, "Inter", "Regular")
    expect(fontMocks.markLoaded).toHaveBeenCalledWith(
      "Missing Serif",
      "Black Italic",
      regular
    )
  })
})

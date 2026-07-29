import { readFile } from "node:fs/promises"

import { createEditor } from "@open-pencil/core/editor"
import { exportFigFile, parseFigFile } from "@open-pencil/core/io/formats/fig"
import { fontManager } from "@open-pencil/core/text"
import { beforeAll, describe, expect, it } from "vitest"

describe("FIG text export", () => {
  beforeAll(async () => {
    const font = await readFile(
      new URL("../../../public/Inter-Regular.ttf", import.meta.url)
    )
    fontManager.markLoaded(
      "Inter",
      "Regular",
      font.buffer.slice(font.byteOffset, font.byteOffset + font.byteLength)
    )
  })

  it("exports editable Inter text when OpenType shaping is unsupported", async () => {
    const editor = createEditor()
    const textId = editor.createShape("TEXT", 24, 32, 320, 80)
    editor.updateNode(textId, {
      fontFamily: "Inter",
      fontSize: 32,
      fontWeight: 400,
      text: "Agent headline",
    })

    const data = await exportFigFile(editor.graph)
    const restored = await parseFigFile(data.slice().buffer, {
      populate: "all",
    })
    const text = [...restored.getAllNodes()].find(
      (node) => node.type === "TEXT"
    )

    expect(text).toMatchObject({
      fontFamily: "Inter",
      fontSize: 32,
      text: "Agent headline",
    })
  })
})

import { describe, expect, it } from "vitest"

import { extractImageFilesFromClipboard, filterImageFiles } from "./use"

describe("canvas drop helpers", () => {
  it("filters supported image files", () => {
    const png = new File(["png"], "image.png", { type: "image/png" })
    const webp = new File(["webp"], "image.webp", { type: "image/webp" })
    const text = new File(["text"], "notes.txt", { type: "text/plain" })

    expect(filterImageFiles([png, webp, text])).toEqual([png, webp])
  })

  it("extracts image files from clipboard events", () => {
    const jpeg = new File(["jpg"], "image.jpg", { type: "image/jpeg" })
    const svg = new File(["svg"], "icon.svg", { type: "image/svg+xml" })
    const event = {
      clipboardData: {
        files: [jpeg, svg],
      },
    } as unknown as ClipboardEvent

    expect(extractImageFilesFromClipboard(event)).toEqual([jpeg])
  })
})

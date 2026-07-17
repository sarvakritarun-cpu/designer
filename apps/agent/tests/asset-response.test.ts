import { describe, expect, it } from "vitest"

import { createAssetContentResponse } from "../agent/lib/assets/response"

function createStream(content: string) {
  const bytes = new TextEncoder().encode(content)

  return {
    bytes,
    stream: new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes)
        controller.close()
      },
    }),
  }
}

describe("asset content responses", () => {
  it("streams the complete body when private Blob omits content-length", async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"></svg>'
    const { stream } = createStream(svg)
    const response = createAssetContentResponse({
      contentType: "image/svg+xml",
      declaredSize: 0,
      etag: 'W/"vector"',
      stream,
    })

    expect(response.headers.get("content-length")).toBeNull()
    expect(await response.text()).toBe(svg)
  })

  it("preserves a trustworthy positive content length", async () => {
    const { bytes, stream } = createStream("vector")
    const response = createAssetContentResponse({
      contentType: "image/svg+xml",
      declaredSize: bytes.byteLength,
      etag: 'W/"vector"',
      stream,
    })

    expect(response.headers.get("content-length")).toBe(
      String(bytes.byteLength)
    )
    expect(await response.text()).toBe("vector")
  })
})

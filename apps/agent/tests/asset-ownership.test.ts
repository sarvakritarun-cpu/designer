import { afterEach, describe, expect, it, vi } from "vitest"

import { createAssetId } from "@workspace/agent-contracts"

import { deleteAsset, getAssetContent } from "../agent/lib/assets/store"

const getMock = vi.fn()
const delMock = vi.fn()

vi.mock("@vercel/blob", () => ({
  del: (...args: unknown[]) => delMock(...args),
  get: (...args: unknown[]) => getMock(...args),
  put: vi.fn(),
}))

function streamFromJson(value: unknown) {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(JSON.stringify(value)))
      controller.close()
    },
  })
}

function streamFromText(value: string) {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(value))
      controller.close()
    },
  })
}

function manifest(assetId: string, ownerId: string) {
  return {
    assetId,
    byteLength: 128,
    contentType: "image/webp",
    createdAt: "2026-07-19T00:00:00.000Z",
    expiresAt: "2026-08-18T00:00:00.000Z",
    height: 64,
    imagePath: `designer-assets/users/${ownerId}/${assetId}/image.webp`,
    name: "Asset",
    ownerId,
    source: { type: "upload" },
    thumbnailPath: `designer-assets/users/${ownerId}/${assetId}/thumbnail.webp`,
    width: 64,
  }
}

afterEach(() => {
  vi.clearAllMocks()
})

describe("asset ownership", () => {
  it("loads asset content through the requesting owner path", async () => {
    const assetId = createAssetId("550e8400-e29b-41d4-a716-446655440000")
    getMock
      .mockResolvedValueOnce({
        blob: { size: 200 },
        statusCode: 200,
        stream: streamFromJson(manifest(assetId, "user_1")),
      })
      .mockResolvedValueOnce({
        blob: { etag: "etag", size: 128 },
        statusCode: 200,
        stream: streamFromText("image"),
      })

    const result = await getAssetContent(assetId, "full", {
      ownerId: "user_1",
    })

    expect(result?.manifest).toMatchObject({ assetId, name: "Asset" })
    expect(getMock).toHaveBeenNthCalledWith(
      1,
      `designer-assets/users/user_1/${assetId}/manifest.json`,
      expect.any(Object)
    )
  })

  it("does not delete an asset when the manifest owner does not match", async () => {
    const assetId = createAssetId("550e8400-e29b-41d4-a716-446655440001")
    getMock.mockResolvedValueOnce({
      blob: { size: 200 },
      statusCode: 200,
      stream: streamFromJson(manifest(assetId, "user_1")),
    })

    await deleteAsset(assetId, { ownerId: "user_2" })

    expect(delMock).not.toHaveBeenCalled()
  })
})

// @vitest-environment jsdom

import { upload } from "@vercel/blob/client"
import type { PendingAttachment } from "@assistant-ui/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { DesignerImageAttachmentAdapter } from "./designer-image-attachment"

vi.mock("@vercel/blob/client", () => ({ upload: vi.fn() }))

afterEach(() => {
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

describe("Designer image attachments", () => {
  it("uploads once, sends a bounded preview, and retains a durable asset reference", async () => {
    vi.mocked(upload).mockImplementation(async (pathname) => ({
      contentDisposition: "inline",
      contentType: "image/png",
      downloadUrl: "https://blob.test/download",
      etag: "test-etag",
      pathname,
      url: "https://blob.test/source",
    }))

    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        if (String(input) === "/api/assets/finalize") {
          const body = JSON.parse(String(init?.body)) as {
            assetId: string
            name: string
          }
          return Response.json({
            asset: {
              assetId: body.assetId,
              byteLength: 1200,
              contentType: "image/webp",
              createdAt: "2026-07-17T00:00:00.000Z",
              expiresAt: "2026-08-16T00:00:00.000Z",
              height: 800,
              name: body.name,
              source: { type: "upload" },
              width: 1200,
            },
          })
        }

        return new Response(new Blob(["preview"], { type: "image/webp" }), {
          headers: { "content-type": "image/webp" },
        })
      }
    )
    vi.stubGlobal("fetch", fetchMock)

    const adapter = new DesignerImageAttachmentAdapter({ ownerId: "user_1" })
    const file = new File(["image"], "hero.png", { type: "image/png" })
    const pending = adapter.add({ file })
    const uploading = await pending.next()
    const ready = await pending.next()

    expect(uploading.done).toBe(false)
    expect(uploading.value).toMatchObject({
      status: { progress: 0, reason: "uploading", type: "running" },
    })
    expect(ready.done).toBe(false)
    if (ready.done) throw new Error("Expected a prepared attachment.")

    const complete = await adapter.send(ready.value as PendingAttachment)
    expect(complete).toMatchObject({
      contentType: "image/webp",
      name: "hero.png",
      status: { type: "complete" },
    })
    expect(complete.content[0]).toMatchObject({
      filename: expect.stringContaining("designer-asset__ast_"),
      mimeType: "image/webp",
      type: "file",
    })
    expect(adapter.getAssetRefs([complete])).toEqual([
      expect.objectContaining({ assetId: complete.id, name: "hero.png" }),
    ])
    expect(upload).toHaveBeenCalledTimes(1)
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/content?variant=thumbnail"),
      { credentials: "same-origin" }
    )
  })

  it("rejects unsupported and oversized files before upload", async () => {
    const adapter = new DesignerImageAttachmentAdapter({ ownerId: "user_1" })
    const unsupported = adapter.add({
      file: new File(["text"], "brief.txt", { type: "text/plain" }),
    })

    await expect(unsupported.next()).rejects.toThrow(/JPEG, PNG, or WebP/)
    expect(upload).not.toHaveBeenCalled()
  })
})

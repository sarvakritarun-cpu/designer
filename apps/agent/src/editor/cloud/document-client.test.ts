import {
  DesignerDocumentDetailSchema,
  DesignerDocumentVersionIdSchema,
  type DesignerDocumentLeaseCredential,
} from "@workspace/agent-contracts"
import { afterEach, describe, expect, it, vi } from "vitest"

import {
  leaseCredentialPayload,
  loadCloudDocumentSnapshot,
  sha256Hex,
} from "./document-client"

describe("cloud document client", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("removes response-only lease fields from strict request payloads", () => {
    const credential = {
      clientId: "3f9f40b5-540d-43d5-8a01-8ad88b72f4c3",
      expiresAt: "2026-07-26T18:20:21.028Z",
      leaseToken: "x".repeat(32),
    } satisfies DesignerDocumentLeaseCredential & { expiresAt: string }

    expect(leaseCredentialPayload(credential)).toEqual({
      clientId: credential.clientId,
      leaseToken: credential.leaseToken,
    })
  })

  it("downloads and verifies a codec-aware historical native snapshot", async () => {
    const data = Uint8Array.of(79, 80, 68, 83, 1, 2, 3)
    const sha256 = await sha256Hex(data)
    const versionId = DesignerDocumentVersionIdSchema.parse(
      "a4bd31b2-70a1-4c7d-8d76-a2cf8a5ac167"
    )
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            byteLength: data.byteLength,
            codec: "open-pencil-native-v1",
            downloadUrl: "https://storage.example.test/version.opd",
            expiresAt: "2026-08-01T12:00:00.000Z",
            sha256,
            versionId,
          }),
          { headers: { "content-type": "application/json" }, status: 200 }
        )
      )
      .mockResolvedValueOnce(new Response(data, { status: 200 }))
    vi.stubGlobal("fetch", fetchMock)

    const snapshot = await loadCloudDocumentSnapshot(
      DesignerDocumentDetailSchema.parse({
        createdAt: "2026-08-01T10:00:00.000Z",
        currentVersionId: versionId,
        deletedAt: null,
        id: "27522e3c-ec20-4238-a30e-91da3ef7c856",
        revision: 2,
        roomId: "cbf31dd1-1cec-49e5-a8a8-e96bc1e0ac73",
        title: "Native design",
        updatedAt: "2026-08-01T11:00:00.000Z",
        viewState: {
          activePageId: "0:2",
          activePageIndex: 0,
          panX: 0,
          panY: 0,
          zoom: 1,
        },
      }),
      versionId
    )

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      `/api/documents/27522e3c-ec20-4238-a30e-91da3ef7c856/download-intent?versionId=${versionId}`,
      { credentials: "same-origin", method: "POST" }
    )
    expect(snapshot).toEqual({
      codec: "open-pencil-native-v1",
      data,
      sha256,
      versionId,
    })
  })
})

import { CreateDesignerSaveIntentRequestSchema } from "@workspace/agent-contracts"
import { describe, expect, it } from "vitest"

import { documentErrorResponse } from "./http"

describe("documentErrorResponse", () => {
  it("maps oversized snapshots to the public 413 error", async () => {
    const parsed = CreateDesignerSaveIntentRequestSchema.safeParse({
      baseRevision: 0,
      byteLength: 64 * 1024 * 1024 + 1,
      clientId: "8beca16c-10e0-435e-b749-b95dc6b50c0a",
      clientSaveId: "468cffc3-3594-44a7-8255-34b04689d8d3",
      codec: "open-pencil-fig",
      leaseToken: "a".repeat(43),
      sha256: "0".repeat(64),
      source: "autosave",
    })
    if (parsed.success) throw new Error("Expected schema validation to fail.")

    const response = documentErrorResponse(parsed.error)
    expect(response.status).toBe(413)
    await expect(response.json()).resolves.toEqual({
      error: {
        code: "SNAPSHOT_TOO_LARGE",
        message: "The document snapshot exceeds the 64 MiB limit.",
      },
    })
  })
})

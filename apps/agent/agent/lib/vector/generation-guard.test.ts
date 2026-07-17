import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createAssetId } from "@workspace/agent-contracts"

const blobs = new Map<string, string>()

vi.mock("@vercel/blob", () => ({
  get: vi.fn(async (pathname: string) => {
    const value = blobs.get(pathname)
    if (!value) return null
    return {
      statusCode: 200,
      stream: new Blob([value]).stream(),
    }
  }),
  put: vi.fn(
    async (
      pathname: string,
      value: string,
      options: { allowOverwrite: boolean }
    ) => {
      if (!options.allowOverwrite && blobs.has(pathname)) {
        throw new Error("already exists")
      }
      blobs.set(pathname, value)
      return { pathname }
    }
  ),
}))

import {
  claimVectorGeneration,
  completeVectorGeneration,
  failVectorGeneration,
} from "./generation-guard"

beforeEach(() => blobs.clear())
afterEach(() => vi.clearAllMocks())

describe("vector generation guard", () => {
  it("allows one claim and blocks a duplicate paid call while in progress", async () => {
    const claim = await claimVectorGeneration({
      sessionId: "session-1",
      turnId: "turn-1",
    })

    expect(claim.replay).toBe(false)
    await expect(
      claimVectorGeneration({ sessionId: "session-1", turnId: "turn-1" })
    ).rejects.toThrow(/already being generated/)
  })

  it("returns the stored asset for durable replay after completion", async () => {
    const claim = await claimVectorGeneration({
      sessionId: "session-2",
      turnId: "turn-2",
    })
    if (claim.replay)
      throw new Error("Expected the first call to own the claim.")
    const asset = {
      assetId: createAssetId("123e4567-e89b-42d3-a456-426614174000"),
      byteLength: 500,
      contentType: "image/svg+xml" as const,
      createdAt: "2026-07-17T10:00:00.000Z",
      expiresAt: "2026-08-16T10:00:00.000Z",
      height: 100,
      kind: "vector" as const,
      name: "Bird mark",
      pathCount: 2,
      source: {
        model: "recraftv4_1_pro_vector" as const,
        promptHash: "a".repeat(64),
        seed: 42,
        type: "recraft" as const,
      },
      width: 100,
    }

    await completeVectorGeneration(claim.pathname, asset)
    await expect(
      claimVectorGeneration({ sessionId: "session-2", turnId: "turn-2" })
    ).resolves.toMatchObject({ asset, replay: true })
  })

  it("fails closed after an uncertain or failed generation", async () => {
    const claim = await claimVectorGeneration({
      sessionId: "session-3",
      turnId: "turn-3",
    })
    if (claim.replay)
      throw new Error("Expected the first call to own the claim.")
    await failVectorGeneration(claim.pathname)

    await expect(
      claimVectorGeneration({ sessionId: "session-3", turnId: "turn-3" })
    ).rejects.toThrow(/will not be retried/)
  })
})

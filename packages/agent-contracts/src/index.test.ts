import { describe, expect, it } from "vitest"

import {
  AGENT_BRIDGE_PROTOCOL_VERSION,
  BridgeClientMessageSchema,
  BridgeRoomIdSchema,
  BridgeServerMessageSchema,
  createAssetId,
  DEFAULT_DESIGNER_MODEL_ID,
  DesignerTurnContextSchema,
  DesignerStoredAssetRefSchema,
  encodeDesignerAssetFilename,
  GraphicDesignSkillIdSchema,
  ImportSvgFromAssetInputSchema,
  parseDesignerAssetFilename,
} from "./index"

describe("PartyKit bridge contracts", () => {
  const roomId = "9dc029ce-d777-4cc4-ac72-e732fff3798a"

  it("validates room IDs and versioned server envelopes", () => {
    expect(BridgeRoomIdSchema.parse(roomId)).toBe(roomId)
    expect(
      BridgeServerMessageSchema.parse({
        protocolVersion: AGENT_BRIDGE_PROTOCOL_VERSION,
        roomId,
        sessionId: "session-1",
        type: "bridge.ready",
      })
    ).toMatchObject({ roomId, type: "bridge.ready" })
    expect(BridgeRoomIdSchema.safeParse("public").success).toBe(false)
  })

  it("validates browser response envelopes", () => {
    expect(
      BridgeClientMessageSchema.parse({
        response: { id: "request-1", ok: true, result: { created: true } },
        type: "bridge.response",
      })
    ).toMatchObject({
      response: { id: "request-1", ok: true },
      type: "bridge.response",
    })
  })
})

describe("Designer asset contracts", () => {
  it("round-trips an asset ID through the Eve-safe filename envelope", () => {
    const assetId = createAssetId("550e8400-e29b-41d4-a716-446655440000")
    const filename = encodeDesignerAssetFilename(assetId, "Summer Logo.png")

    expect(parseDesignerAssetFilename(filename)).toEqual({
      assetId,
      name: "Summer Logo.png",
    })
  })

  it("rejects unrelated filenames", () => {
    expect(parseDesignerAssetFilename("summer-logo.png")).toBeNull()
  })

  it("accepts a private Recraft vector asset without changing raster assets", () => {
    const assetId = createAssetId("550e8400-e29b-41d4-a716-446655440000")
    const parsed = DesignerStoredAssetRefSchema.parse({
      assetId,
      byteLength: 512,
      contentType: "image/svg+xml",
      createdAt: "2026-07-17T10:00:00.000Z",
      expiresAt: "2026-08-16T10:00:00.000Z",
      height: 512,
      kind: "vector",
      name: "Bird mark",
      pathCount: 4,
      source: {
        model: "recraftv4_1_pro_vector",
        promptHash: "a".repeat(64),
        seed: 42,
        type: "recraft",
      },
      width: 512,
    })

    expect(parsed).toMatchObject({ assetId, kind: "vector", pathCount: 4 })
  })

  it("bounds vector import size and placement", () => {
    const assetId = createAssetId("550e8400-e29b-41d4-a716-446655440000")
    expect(
      ImportSvgFromAssetInputSchema.parse({
        asset_id: assetId,
        target_width: 480,
        x: 24,
        y: 32,
      })
    ).toMatchObject({ asset_id: assetId, target_width: 480 })
    expect(() =>
      ImportSvgFromAssetInputSchema.parse({
        asset_id: assetId,
        target_width: 4_000,
      })
    ).toThrow()
  })

  it("accepts only curated graphic-design skills in turn context", () => {
    expect(
      DesignerTurnContextSchema.parse({
        kind: "designer-turn-context",
        graphicDesignSkill: "logo-design",
        modelSelection: { modelId: DEFAULT_DESIGNER_MODEL_ID },
        version: 1,
      })
    ).toEqual({
      kind: "designer-turn-context",
      graphicDesignSkill: "logo-design",
      modelSelection: { modelId: DEFAULT_DESIGNER_MODEL_ID },
      version: 1,
    })
    expect(GraphicDesignSkillIdSchema.safeParse("website-design").success).toBe(
      false
    )
  })
})

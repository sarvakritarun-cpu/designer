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
  getGraphicDesignFormatPreset,
  GRAPHIC_DESIGN_FORMAT_PRESETS,
  GraphicDesignFormatSelectionSchema,
  GraphicDesignSkillIdSchema,
  ImportSvgFromAssetInputSchema,
  parseDesignerAssetFilename,
  resolveGraphicDesignFormat,
} from "./index"

describe("PartyKit bridge contracts", () => {
  const roomId = "9dc029ce-d777-4cc4-ac72-e732fff3798a"

  it("validates room IDs and versioned server envelopes", () => {
    expect(BridgeRoomIdSchema.parse(roomId)).toBe(roomId)
    expect(
      BridgeServerMessageSchema.parse({
        bridgeRoomId: roomId,
        browserSessionId: "browser-session-1",
        documentId: "550e8400-e29b-41d4-a716-446655440000",
        protocolVersion: AGENT_BRIDGE_PROTOCOL_VERSION,
        type: "bridge.ready",
      })
    ).toMatchObject({ bridgeRoomId: roomId, type: "bridge.ready" })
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
        formatSelection: "youtube-thumbnail",
        kind: "designer-turn-context",
        graphicDesignSkill: "youtube-thumbnail",
        modelSelection: { modelId: DEFAULT_DESIGNER_MODEL_ID },
        version: 1,
      })
    ).toEqual({
      formatSelection: "youtube-thumbnail",
      kind: "designer-turn-context",
      graphicDesignSkill: "youtube-thumbnail",
      modelSelection: { modelId: DEFAULT_DESIGNER_MODEL_ID },
      version: 1,
    })
    expect(GraphicDesignSkillIdSchema.safeParse("website-design").success).toBe(
      false
    )
  })

  it("exposes one validated source of truth for graphic formats", () => {
    expect(GRAPHIC_DESIGN_FORMAT_PRESETS).toHaveLength(4)
    expect(getGraphicDesignFormatPreset("youtube-thumbnail")).toMatchObject({
      height: 720,
      width: 1280,
    })
    expect(GraphicDesignFormatSelectionSchema.parse("auto")).toBe("auto")
    expect(
      GraphicDesignFormatSelectionSchema.safeParse("1920x1080").success
    ).toBe(false)
  })

  it("resolves explicit, inferred, selected, and default formats", () => {
    expect(
      resolveGraphicDesignFormat("Make a YouTube thumbnail", "auto")
    ).toMatchObject({
      id: "youtube-thumbnail",
      source: "inferred",
      width: 1280,
    })
    expect(
      resolveGraphicDesignFormat("Make it 1080 × 1920", "auto")
    ).toMatchObject({
      id: "social-story",
      source: "explicit",
    })
    expect(
      resolveGraphicDesignFormat("Make a story", "landscape-ad")
    ).toMatchObject({
      id: "landscape-ad",
      source: "selected",
    })
    expect(resolveGraphicDesignFormat("Make a graphic", "auto")).toMatchObject({
      id: "social-square",
      source: "default",
    })
    expect(resolveGraphicDesignFormat("Make it 1920x1080", "auto")).toEqual({
      height: 1080,
      status: "unsupported-custom",
      width: 1920,
    })
  })
})

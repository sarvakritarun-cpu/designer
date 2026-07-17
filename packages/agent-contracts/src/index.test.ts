import { describe, expect, it } from "vitest"

import {
  createAssetId,
  encodeDesignerAssetFilename,
  parseDesignerAssetFilename,
} from "./index"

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
})

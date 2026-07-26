import { describe, expect, it } from "vitest"

import {
  getAssetStorageMode,
  getDocumentStorageMode,
  getDocumentVersionObjectKey,
  getR2AssetContentKey,
  getR2AssetQuarantineKey,
  getR2AssetThumbnailKey,
  hexSha256ToBase64,
  readR2Configuration,
} from "./r2"

describe("R2 storage configuration", () => {
  it("keeps legacy storage active until an explicit cutover", () => {
    const env = { NODE_ENV: "production" } as NodeJS.ProcessEnv
    expect(getDocumentStorageMode(env)).toBe("indexeddb")
    expect(getAssetStorageMode(env)).toBe("vercel")
  })

  it("rejects incomplete credentials", () => {
    expect(() =>
      readR2Configuration({
        NODE_ENV: "test",
        R2_ACCOUNT_ID: "account",
      } as NodeJS.ProcessEnv)
    ).toThrow("R2_ACCESS_KEY_ID")
  })

  it("derives immutable owner-scoped keys", () => {
    expect(getDocumentVersionObjectKey("user/a", "doc", "version")).toBe(
      "users/user%2Fa/documents/doc/versions/version.fig"
    )
    expect(getR2AssetQuarantineKey("user", "asset")).toBe(
      "users/user/assets/asset/quarantine/source"
    )
    expect(getR2AssetContentKey("user", "asset", "raster")).toBe(
      "users/user/assets/asset/image.webp"
    )
    expect(getR2AssetContentKey("user", "asset", "vector")).toBe(
      "users/user/assets/asset/vector.svg"
    )
    expect(getR2AssetThumbnailKey("user", "asset")).toBe(
      "users/user/assets/asset/thumbnail.webp"
    )
  })

  it("converts the hexadecimal digest used by the APIs to S3 checksum form", () => {
    expect(hexSha256ToBase64("00".repeat(32))).toBe(
      "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="
    )
  })
})

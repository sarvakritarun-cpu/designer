import { describe, expect, it } from "vitest"

import {
  buildR2UploadCommandInput,
  buildR2UploadHeaders,
  getDocumentCodecContentType,
  getAssetStorageMode,
  getDocumentStorageMode,
  getDocumentVersionObjectKey,
  getR2AssetContentKey,
  getR2AssetQuarantineKey,
  getR2AssetThumbnailKey,
  hexSha256ToBase64,
  nativeDocumentWritesEnabled,
  readR2Configuration,
} from "./r2"

describe("R2 storage configuration", () => {
  it("keeps legacy storage active until an explicit cutover", () => {
    const env = { NODE_ENV: "production" } as NodeJS.ProcessEnv
    expect(getDocumentStorageMode(env)).toBe("indexeddb")
    expect(getAssetStorageMode(env)).toBe("vercel")
    expect(nativeDocumentWritesEnabled(env)).toBe(true)
    expect(
      nativeDocumentWritesEnabled({
        NATIVE_DOCUMENT_WRITES_ENABLED: "0",
        NODE_ENV: "test",
      } as NodeJS.ProcessEnv)
    ).toBe(false)
  })

  it("gates native writes deterministically by user and document", () => {
    const env = {
      NATIVE_DOCUMENT_WRITES_ENABLED: "1",
      NATIVE_DOCUMENT_WRITES_ROLLOUT_PERCENT: "35",
      NODE_ENV: "test",
    } as NodeJS.ProcessEnv
    const first = nativeDocumentWritesEnabled(env, "user-1:document-1")
    expect(nativeDocumentWritesEnabled(env, "user-1:document-1")).toBe(first)
    expect(
      nativeDocumentWritesEnabled(
        {
          NATIVE_DOCUMENT_WRITES_ROLLOUT_PERCENT: "0",
          NODE_ENV: "test",
        } as NodeJS.ProcessEnv,
        "user-1:document-1"
      )
    ).toBe(false)
    expect(
      nativeDocumentWritesEnabled(
        {
          NATIVE_DOCUMENT_WRITES_ROLLOUT_PERCENT: "100",
          NODE_ENV: "test",
        } as NodeJS.ProcessEnv,
        "user-1:document-1"
      )
    ).toBe(true)
    expect(() =>
      nativeDocumentWritesEnabled(
        {
          NATIVE_DOCUMENT_WRITES_ROLLOUT_PERCENT: "101",
          NODE_ENV: "test",
        } as NodeJS.ProcessEnv,
        "user-1:document-1"
      )
    ).toThrow("between 0 and 100")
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
    expect(
      getDocumentVersionObjectKey(
        "user/a",
        "doc",
        "version",
        "open-pencil-native-v1"
      )
    ).toBe("users/user%2Fa/documents/doc/versions/version.opd")
    expect(getDocumentCodecContentType("open-pencil-native-v1")).toBe(
      "application/vnd.sarvakrit.designer+opds"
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

  it("does not sign browser-controlled content length into upload URLs", () => {
    expect(
      buildR2UploadCommandInput({
        bucket: "designer-storage-production",
        contentType: "application/octet-stream",
        key: "users/user/documents/document/versions/version.fig",
        sha256: "00".repeat(32),
      })
    ).toMatchObject({
      Bucket: "designer-storage-production",
      ChecksumSHA256: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
      ContentType: "application/octet-stream",
      IfNoneMatch: "*",
      Key: "users/user/documents/document/versions/version.fig",
      Metadata: { sha256: "00".repeat(32) },
    })
    expect(
      buildR2UploadCommandInput({
        bucket: "designer-storage-production",
        contentType: "application/octet-stream",
        key: "key",
        sha256: "00".repeat(32),
      })
    ).not.toHaveProperty("ContentLength")
  })

  it("keeps checksum metadata in the presigned command instead of client headers", () => {
    const input = buildR2UploadCommandInput({
      bucket: "designer-storage-production",
      contentType: "application/octet-stream",
      key: "key",
      sha256: "00".repeat(32),
    })

    expect(input.ChecksumSHA256).toBe(
      "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="
    )
    expect(input.Metadata).toEqual({ sha256: "00".repeat(32) })
    expect(
      buildR2UploadHeaders("application/octet-stream", "00".repeat(32))
    ).toEqual({
      "content-type": "application/octet-stream",
      "if-none-match": "*",
      "x-amz-meta-sha256": "00".repeat(32),
    })
  })
})

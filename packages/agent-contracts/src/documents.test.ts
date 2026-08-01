import { describe, expect, it } from "vitest"

import {
  CreateDesignerSaveIntentRequestSchema,
  DesignerDocumentViewStateSchema,
} from "./documents"

describe("cloud document contracts", () => {
  it("accepts a complete save intent", () => {
    expect(
      CreateDesignerSaveIntentRequestSchema.parse({
        baseRevision: 4,
        byteLength: 1024,
        clientId: "ad4f0560-9a9d-49f7-990e-ddf972289c47",
        clientSaveId: "b51f1e9e-af9c-4d5a-aed4-e79d83691bf0",
        codec: "open-pencil-fig",
        leaseToken: "a".repeat(43),
        sha256: "0".repeat(64),
        source: "autosave",
      }).baseRevision
    ).toBe(4)

    expect(
      CreateDesignerSaveIntentRequestSchema.parse({
        baseRevision: 5,
        byteLength: 2048,
        clientId: "ad4f0560-9a9d-49f7-990e-ddf972289c47",
        clientSaveId: "b51f1e9e-af9c-4d5a-aed4-e79d83691bf0",
        codec: "open-pencil-native-v1",
        leaseToken: "a".repeat(43),
        sha256: "1".repeat(64),
        source: "migration",
      }).codec
    ).toBe("open-pencil-native-v1")
  })

  it("rejects oversized snapshots and malformed digests", () => {
    expect(
      CreateDesignerSaveIntentRequestSchema.safeParse({
        baseRevision: 0,
        byteLength: 64 * 1024 * 1024 + 1,
        clientId: crypto.randomUUID(),
        clientSaveId: crypto.randomUUID(),
        codec: "open-pencil-fig",
        leaseToken: "a".repeat(43),
        sha256: "not-a-digest",
        source: "autosave",
      }).success
    ).toBe(false)
  })

  it("bounds viewport state", () => {
    expect(
      DesignerDocumentViewStateSchema.safeParse({
        activePageId: "",
        activePageIndex: 0,
        panX: 0,
        panY: 0,
        zoom: 1000,
      }).success
    ).toBe(false)
  })
})

import type { DesignerDocumentLeaseCredential } from "@workspace/agent-contracts"
import { describe, expect, it } from "vitest"

import { leaseCredentialPayload } from "./document-client"

describe("cloud document client", () => {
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
})

import { jwtVerify } from "jose"
import { describe, expect, it } from "vitest"

import { createAgentBridgeTicket } from "./bridge-ticket"

describe("agent bridge tickets", () => {
  it("issues a one-minute room-bound ticket without exposing credentials", async () => {
    const signingKey = "k".repeat(32)
    const response = await createAgentBridgeTicket({
      bridgeRoomId: "9dc029ce-d777-4cc4-ac72-e732fff3798a",
      browserSessionId: "browser-session-1",
      clientId: "6ba7b810-9dad-41d1-80b4-00c04fd430c8",
      documentId: "550e8400-e29b-41d4-a716-446655440000",
      env: { PARTYKIT_TICKET_SIGNING_KEY_CURRENT: signingKey },
      ownerId: "user-1",
      title: "Cloud design",
    })
    const verified = await jwtVerify(
      response.ticket,
      new TextEncoder().encode(signingKey),
      {
        audience: "designer-partykit",
        issuer: "designer-agent",
      }
    )

    expect(response.protocolVersion).toBe("0.3.0")
    expect(Date.parse(response.expiresAt) - Date.now()).toBeGreaterThan(50_000)
    expect(verified.payload).toMatchObject({
      bridgeRoomId: response.bridgeRoomId,
      browserSessionId: "browser-session-1",
      clientId: "6ba7b810-9dad-41d1-80b4-00c04fd430c8",
      documentId: "550e8400-e29b-41d4-a716-446655440000",
      sub: "user-1",
    })
    expect(verified.payload).not.toHaveProperty("leaseToken")
    expect(verified.payload).not.toHaveProperty("oauthToken")
  })

  it("rejects a short signing key", async () => {
    await expect(
      createAgentBridgeTicket({
        bridgeRoomId: "9dc029ce-d777-4cc4-ac72-e732fff3798a",
        browserSessionId: "browser-session-1",
        clientId: "6ba7b810-9dad-41d1-80b4-00c04fd430c8",
        documentId: "550e8400-e29b-41d4-a716-446655440000",
        env: { PARTYKIT_TICKET_SIGNING_KEY_CURRENT: "short" },
        ownerId: "user-1",
        title: "Cloud design",
      })
    ).rejects.toThrow("at least 32 characters")
  })
})

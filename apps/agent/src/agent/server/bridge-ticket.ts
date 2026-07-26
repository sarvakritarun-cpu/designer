import { randomUUID } from "node:crypto"

import {
  AGENT_BRIDGE_PROTOCOL_VERSION,
  BridgeTicketClaimsSchema,
  type BridgeRoomId,
  type CreateAgentBridgeTicketResponse,
} from "@workspace/agent-contracts"
import { SignJWT } from "jose"

const TICKET_AUDIENCE = "designer-partykit"
const TICKET_ISSUER = "designer-agent"
const TICKET_LIFETIME_SECONDS = 60

type TicketEnv = Record<string, string | undefined>

function signingKey(env: TicketEnv) {
  const key = env.PARTYKIT_TICKET_SIGNING_KEY_CURRENT?.trim() ?? ""
  if (key.length < 32) {
    throw new Error(
      "PARTYKIT_TICKET_SIGNING_KEY_CURRENT must contain at least 32 characters."
    )
  }
  return new TextEncoder().encode(key)
}

export async function createAgentBridgeTicket(input: {
  bridgeRoomId: BridgeRoomId
  browserSessionId: string
  clientId: string
  documentId: string
  ownerId: string
  title: string
  env?: TicketEnv
}): Promise<CreateAgentBridgeTicketResponse> {
  const now = Math.floor(Date.now() / 1_000)
  const expiresAtSeconds = now + TICKET_LIFETIME_SECONDS
  const claims = BridgeTicketClaimsSchema.parse({
    aud: TICKET_AUDIENCE,
    bridgeRoomId: input.bridgeRoomId,
    browserSessionId: input.browserSessionId,
    clientId: input.clientId,
    documentId: input.documentId,
    exp: expiresAtSeconds,
    iat: now,
    iss: TICKET_ISSUER,
    jti: randomUUID(),
    sub: input.ownerId,
    title: input.title,
  })
  const ticket = await new SignJWT({
    bridgeRoomId: claims.bridgeRoomId,
    browserSessionId: claims.browserSessionId,
    clientId: claims.clientId,
    documentId: claims.documentId,
    title: claims.title,
  })
    .setProtectedHeader({ alg: "HS256", kid: "current", typ: "JWT" })
    .setAudience(claims.aud)
    .setExpirationTime(claims.exp)
    .setIssuedAt(claims.iat)
    .setIssuer(claims.iss)
    .setJti(claims.jti)
    .setSubject(claims.sub)
    .sign(signingKey(input.env ?? process.env))

  return {
    bridgeRoomId: input.bridgeRoomId,
    expiresAt: new Date(expiresAtSeconds * 1_000).toISOString(),
    protocolVersion: AGENT_BRIDGE_PROTOCOL_VERSION,
    ticket,
  }
}

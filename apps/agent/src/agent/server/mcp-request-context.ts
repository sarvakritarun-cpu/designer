import { AsyncLocalStorage } from "node:async_hooks"
import { createHash } from "node:crypto"

import { BridgeRoomIdSchema } from "@workspace/agent-contracts"

export type McpRequestContext = {
  legacyDocumentId: string | null
  legacyRoomId: string | null
  mcpSessionId: string | null
  oauthClientId: string | null
  roomId: string | null
  routingKey: string | null
  scopes: readonly string[]
  userId: string | null
}

const storage = new AsyncLocalStorage<McpRequestContext>()

export function parseMcpRoomId(request: Request) {
  const value = new URL(request.url).searchParams.get("room")
  const parsed = BridgeRoomIdSchema.safeParse(value)
  return parsed.success ? parsed.data : null
}

export function runWithMcpRequestContext<T>(
  context: McpRequestContext,
  callback: () => T
) {
  return storage.run(context, callback)
}

export function getMcpRequestContext(): McpRequestContext {
  return (
    storage.getStore() ?? {
      legacyDocumentId: null,
      legacyRoomId: null,
      mcpSessionId: null,
      oauthClientId: null,
      roomId: null,
      routingKey: null,
      scopes: [],
      userId: null,
    }
  )
}

export function createMcpRoutingKey(input: {
  mcpSessionId: string | null
  oauthClientId: string
  userId: string
}) {
  return createHash("sha256")
    .update(input.userId)
    .update("\0")
    .update(input.oauthClientId)
    .update("\0")
    .update(input.mcpSessionId ?? "default")
    .digest("hex")
}

export function hashMcpIdentifier(value: string) {
  return createHash("sha256").update(value).digest("hex").slice(0, 16)
}

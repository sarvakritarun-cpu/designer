import { AsyncLocalStorage } from "node:async_hooks"

import { BridgeRoomIdSchema } from "@workspace/agent-contracts"

export type McpRequestContext = {
  roomId: string | null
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
  return storage.getStore() ?? { roomId: null }
}

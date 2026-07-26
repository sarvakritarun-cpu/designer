import { createHash } from "node:crypto"

import { dbClient } from "@/db/client"

const HOUSEKEEPING_CLIENT_KEY = "__agent_mcp_rate_limit_housekeeping__"
const HOUSEKEEPING_INTERVAL_MS = 15 * 60 * 1_000

async function cleanupRateLimitsIfDue() {
  const rows = await dbClient`
    insert into agent_mcp_rate_limit (
      client_key, bucket_start, protocol_requests, tool_calls, updated_at
    ) values (
      ${HOUSEKEEPING_CLIENT_KEY}, timestamp '1970-01-01', 0, 0, now()
    ) on conflict (client_key, bucket_start) do update set updated_at = now()
    where agent_mcp_rate_limit.updated_at <=
      now() - (${HOUSEKEEPING_INTERVAL_MS} * interval '1 millisecond')
    returning client_key
  `
  if (!rows.length) return

  await dbClient`
    delete from agent_mcp_rate_limit
    where bucket_start < now() - interval '2 hours'
      and client_key not in (
        '__agent_mcp_rate_limit_housekeeping__',
        '__agent_bridge_housekeeping__'
      )
  `
}

export async function enforceMcpRateLimit(input: {
  clientAddress: string
  isToolCall: boolean
  principal?: string | null
}) {
  const clientKey = createHash("sha256")
    .update(input.principal || `ip:${input.clientAddress}`)
    .digest("hex")
  const [row] = await dbClient<
    {
      protocol_requests: number
      tool_calls: number
    }[]
  >`
    insert into agent_mcp_rate_limit (
      client_key, bucket_start, protocol_requests, tool_calls, updated_at
    ) values (
      ${clientKey}, date_trunc('minute', now()), 1,
      ${input.isToolCall ? 1 : 0}, now()
    ) on conflict (client_key, bucket_start) do update set
      protocol_requests = agent_mcp_rate_limit.protocol_requests + 1,
      tool_calls = agent_mcp_rate_limit.tool_calls + ${input.isToolCall ? 1 : 0},
      updated_at = now()
    returning protocol_requests, tool_calls
  `
  await cleanupRateLimitsIfDue().catch(() => undefined)
  return {
    allowed:
      (row?.protocol_requests ?? 0) <= 120 && (row?.tool_calls ?? 0) <= 30,
    protocolRemaining: Math.max(0, 120 - (row?.protocol_requests ?? 0)),
    toolRemaining: Math.max(0, 30 - (row?.tool_calls ?? 0)),
  }
}

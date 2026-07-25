import { xmcpHandler } from "@xmcp/adapter"

import {
  parseMcpRoomId,
  runWithMcpRequestContext,
} from "@/agent/server/mcp-request-context"
import { enforceMcpRateLimit } from "@/agent/server/mcp-rate-limit"

export const maxDuration = 30
export const runtime = "nodejs"

const MAX_REQUEST_BYTES = 1_048_576

function noStore(response: Response) {
  const headers = new Headers(response.headers)
  headers.set("cache-control", "no-store")
  return new Response(response.body, {
    headers,
    status: response.status,
    statusText: response.statusText,
  })
}

function clientAddress(request: Request) {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  )
}

async function inspectRequest(request: Request) {
  if (request.method !== "POST") return { isToolCall: false }
  const declaredLength = Number(request.headers.get("content-length"))
  if (Number.isFinite(declaredLength) && declaredLength > MAX_REQUEST_BYTES) {
    return { tooLarge: true }
  }
  try {
    const bytes = await request.clone().arrayBuffer()
    if (bytes.byteLength > MAX_REQUEST_BYTES) return { tooLarge: true }
    const body = JSON.parse(new TextDecoder().decode(bytes)) as {
      method?: unknown
    }
    return { isToolCall: body.method === "tools/call" }
  } catch {
    return { isToolCall: false }
  }
}

async function handleRequest(request: Request) {
  const inspection = await inspectRequest(request)
  if (inspection.tooLarge) {
    return noStore(
      Response.json(
        {
          error: { code: -32_000, message: "Request body exceeds 1 MiB." },
          id: null,
          jsonrpc: "2.0",
        },
        { status: 413 }
      )
    )
  }

  const limit = await enforceMcpRateLimit({
    clientAddress: clientAddress(request),
    isToolCall: inspection.isToolCall ?? false,
  })
  if (!limit.allowed) {
    return noStore(
      Response.json(
        {
          error: { code: -32_029, message: "MCP rate limit exceeded." },
          id: null,
          jsonrpc: "2.0",
        },
        {
          headers: {
            "retry-after": "60",
            "x-ratelimit-protocol-remaining": String(limit.protocolRemaining),
            "x-ratelimit-tool-remaining": String(limit.toolRemaining),
          },
          status: 429,
        }
      )
    )
  }

  return noStore(await xmcpHandler(request))
}

function handle(request: Request) {
  return runWithMcpRequestContext({ roomId: parseMcpRoomId(request) }, () =>
    handleRequest(request)
  )
}

export const GET = handle
export const POST = handle

export function DELETE() {
  return new Response(null, {
    headers: { "cache-control": "no-store" },
    status: 204,
  })
}

export function OPTIONS() {
  return new Response(null, {
    headers: {
      "access-control-allow-headers":
        "content-type, authorization, mcp-protocol-version, mcp-session-id, last-event-id",
      "access-control-allow-methods": "GET, POST, DELETE, OPTIONS",
      "access-control-allow-origin": "*",
      "access-control-max-age": "86400",
      "cache-control": "no-store",
    },
    status: 204,
  })
}

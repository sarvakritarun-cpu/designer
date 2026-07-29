import { randomUUID } from "node:crypto"

import { withAuth, xmcpHandler, type AuthInfo } from "@xmcp/adapter"

import {
  ensureDesignerBridgeProfile,
  findOwnedLegacyDocumentTarget,
} from "@/agent/server/bridge-profile"
import { readMcpAuthMode, verifyMcpToken } from "@/agent/server/mcp-auth"
import {
  createMcpRoutingKey,
  hashMcpIdentifier,
  parseMcpRoomId,
  runWithMcpRequestContext,
} from "@/agent/server/mcp-request-context"
import { enforceMcpRateLimit } from "@/agent/server/mcp-rate-limit"
import { withMcpCors } from "@/agent/server/mcp-response"
import { UserPartyKitBridgeCoordinator } from "@/agent/server/partykit-bridge"

export const maxDuration = 30
export const runtime = "nodejs"

const MAX_REQUEST_BYTES = 1_048_576

function noStore(response: Response) {
  const headers = new Headers(response.headers)
  headers.set("cache-control", "no-store")
  return withMcpCors(
    new Response(response.body, {
      headers,
      status: response.status,
      statusText: response.statusText,
    })
  )
}

function clientAddress(request: Request) {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  )
}

function rateLimitResponse(limit: {
  protocolRemaining: number
  toolRemaining: number
}) {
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

  const authInfo = requestAuth(request)
  const authUserId =
    typeof authInfo?.extra?.userId === "string" ? authInfo.extra.userId : null
  const limit = await enforceMcpRateLimit({
    clientAddress: clientAddress(request),
    isToolCall: inspection.isToolCall ?? false,
    principal:
      authUserId && authInfo?.clientId
        ? `oauth:${authUserId}:${authInfo.clientId}`
        : null,
  })
  if (!limit.allowed) return rateLimitResponse(limit)

  return noStore(await xmcpHandler(request))
}

function requestAuth(request: Request) {
  return (request as Request & { auth?: AuthInfo }).auth
}

function legacyExpiryState() {
  const configured = process.env.LEGACY_ROOM_URLS_EXPIRE_AT?.trim()
  if (!configured) return "active" as const
  const timestamp = Date.parse(configured)
  if (!Number.isFinite(timestamp)) return "expired" as const
  return timestamp > Date.now() ? ("active" as const) : ("expired" as const)
}

async function handleWithContext(request: Request) {
  const roomId = parseMcpRoomId(request)
  const hasRoomQuery = new URL(request.url).searchParams.has("room")
  const authInfo = requestAuth(request)
  const userId =
    typeof authInfo?.extra?.userId === "string" ? authInfo.extra.userId : null
  if (readMcpAuthMode() === "oauth" && (!authInfo || !userId)) {
    return new Response(null, { status: 401 })
  }
  if (hasRoomQuery && !roomId) {
    return new Response(null, { status: 404 })
  }
  if (roomId && legacyExpiryState() === "expired") {
    return Response.json(
      {
        error: {
          code: "LEGACY_MCP_URL_EXPIRED",
          message:
            "This room-specific MCP URL has expired. Use /mcp without a room query.",
        },
      },
      { status: 410 }
    )
  }
  const legacyDocumentId =
    roomId && userId
      ? await findOwnedLegacyDocumentTarget(userId, roomId)
      : null
  if (roomId && userId && !legacyDocumentId) {
    return new Response(null, { status: 404 })
  }
  const suppliedSessionId =
    request.headers.get("mcp-session-id")?.trim().slice(0, 200) || null
  let generatedSessionId: string | null = null
  if (!suppliedSessionId && request.method === "POST") {
    try {
      const message = (await request.clone().json()) as { method?: unknown }
      if (message.method === "initialize") generatedSessionId = randomUUID()
    } catch {
      // The xMCP transport returns the canonical parse error.
    }
  }
  const mcpSessionId = suppliedSessionId ?? generatedSessionId
  const oauthClientId = authInfo?.clientId ?? null
  if (userId && oauthClientId) {
    console.info(
      JSON.stringify({
        clientHash: hashMcpIdentifier(oauthClientId),
        event: "mcp.oauth.authorized",
        resultClass: "success",
        userHash: hashMcpIdentifier(userId),
      })
    )
  }

  return runWithMcpRequestContext(
    {
      legacyDocumentId,
      legacyRoomId: roomId,
      mcpSessionId,
      oauthClientId,
      roomId,
      routingKey:
        userId && oauthClientId
          ? createMcpRoutingKey({ mcpSessionId, oauthClientId, userId })
          : null,
      scopes: authInfo?.scopes ?? [],
      userId,
    },
    async () => {
      if (
        request.method === "DELETE" &&
        process.env.AGENT_BRIDGE_ROUTING_MODE === "user" &&
        userId &&
        oauthClientId
      ) {
        const routingKey = createMcpRoutingKey({
          mcpSessionId,
          oauthClientId,
          userId,
        })
        const bridgeRoomId = await ensureDesignerBridgeProfile(userId)
        await new UserPartyKitBridgeCoordinator({
          legacyDocumentId: null,
          ownerId: userId,
          roomId: bridgeRoomId,
          routingKey,
        })
          .clearSelection()
          .catch(() => undefined)
      }
      const response = await handleRequest(request)
      if (!generatedSessionId) return response
      const headers = new Headers(response.headers)
      headers.set("mcp-session-id", generatedSessionId)
      return new Response(response.body, {
        headers,
        status: response.status,
        statusText: response.statusText,
      })
    }
  )
}

const oauthHandler = withAuth(handleWithContext, {
  required: true,
  requiredScopes: ["designer:read"],
  verifyToken: verifyMcpToken,
})

async function handle(request: Request) {
  if (readMcpAuthMode() !== "oauth") return handleWithContext(request)
  const inspection = await inspectRequest(request)
  const ipLimit = await enforceMcpRateLimit({
    clientAddress: clientAddress(request),
    isToolCall: inspection.isToolCall ?? false,
  })
  if (!ipLimit.allowed) return rateLimitResponse(ipLimit)
  return noStore(await oauthHandler(request))
}

export const GET = handle
export const POST = handle

export function DELETE(request: Request) {
  return handle(request)
}

export function OPTIONS() {
  return new Response(null, {
    headers: {
      "access-control-allow-headers":
        "content-type, authorization, mcp-protocol-version, mcp-session-id, last-event-id",
      "access-control-allow-methods": "GET, POST, DELETE, OPTIONS",
      "access-control-allow-origin": "*",
      "access-control-expose-headers":
        "content-type, mcp-session-id, www-authenticate",
      "access-control-max-age": "86400",
      "cache-control": "no-store",
    },
    status: 204,
  })
}

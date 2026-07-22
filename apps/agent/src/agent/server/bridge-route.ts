import { getAuthTrustedOrigins } from "@/lib/auth-env"

export const MAX_BRIDGE_BODY_BYTES = 1_048_576

export class BridgeRouteError extends Error {
  constructor(
    message: string,
    readonly status = 400
  ) {
    super(message)
  }
}

export async function readBridgeJson(request: Request): Promise<unknown> {
  const declaredLength = Number(request.headers.get("content-length"))
  if (
    Number.isFinite(declaredLength) &&
    declaredLength > MAX_BRIDGE_BODY_BYTES
  ) {
    throw new BridgeRouteError("Request body exceeds 1 MiB.", 413)
  }

  const body = await request.text()
  if (new TextEncoder().encode(body).byteLength > MAX_BRIDGE_BODY_BYTES) {
    throw new BridgeRouteError("Request body exceeds 1 MiB.", 413)
  }
  if (!body) return null
  try {
    return JSON.parse(body) as unknown
  } catch {
    throw new BridgeRouteError("Request body must be valid JSON.")
  }
}

export function bridgeHeaders(request: Request) {
  const headers = new Headers({
    "cache-control": "no-store",
    vary: "Origin",
  })
  const origin = request.headers.get("origin")
  if (!origin || getAuthTrustedOrigins().includes(origin)) {
    if (origin) headers.set("access-control-allow-origin", origin)
    headers.set("access-control-allow-credentials", "true")
    headers.set("access-control-allow-headers", "content-type")
    headers.set("access-control-allow-methods", "GET, POST, OPTIONS")
  }
  return headers
}

export function bridgeJson(request: Request, body: unknown, status = 200) {
  return Response.json(body, {
    headers: bridgeHeaders(request),
    status,
  })
}

export function withBridgeHeaders(request: Request, response: Response) {
  const headers = new Headers(response.headers)
  bridgeHeaders(request).forEach((value, name) => headers.set(name, value))
  return new Response(response.body, {
    headers,
    status: response.status,
    statusText: response.statusText,
  })
}

export function bridgeOptions(request: Request) {
  return new Response(null, { headers: bridgeHeaders(request), status: 204 })
}

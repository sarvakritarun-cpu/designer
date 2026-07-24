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

export function bridgeHeaders() {
  const headers = new Headers({
    "access-control-allow-headers": "content-type",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-origin": "*",
    "cache-control": "no-store",
  })
  return headers
}

export function bridgeJson(request: Request, body: unknown, status = 200) {
  void request
  return Response.json(body, {
    headers: bridgeHeaders(),
    status,
  })
}

export function bridgeOptions() {
  return new Response(null, { headers: bridgeHeaders(), status: 204 })
}

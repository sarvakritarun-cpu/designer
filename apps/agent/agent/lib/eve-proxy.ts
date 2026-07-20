import { createDesignerEveToken } from "./auth/eve-auth"

const REQUEST_HEADERS_TO_REMOVE = [
  "connection",
  "content-length",
  "host",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
] as const

const RESPONSE_HEADERS_TO_REMOVE = [
  "connection",
  "content-encoding",
  "content-length",
  "keep-alive",
  "proxy-authenticate",
  "proxy-authorization",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
] as const

type StreamingRequestInit = RequestInit & { duplex?: "half" }
type EveProxyOptions = {
  ownerId?: string
  userEmail?: string | null
  userName?: string | null
}

export type EveProxyFetch = (
  input: URL,
  init: StreamingRequestInit
) => Promise<Response>

function removeHeaders(headers: Headers, names: readonly string[]) {
  for (const name of names) headers.delete(name)
  return headers
}

function createTargetUrl(request: Request, path: readonly string[]) {
  const target = new URL(request.url)
  const suffix = path.map((segment) => encodeURIComponent(segment)).join("/")

  // Vercel selects framework services before Next rewrites, so proxy through
  // Eve's canonical public service route after the request reaches Next.
  target.pathname = suffix ? `/eve/v1/${suffix}` : "/eve/v1"
  return target
}

export async function proxyEveRequest(
  request: Request,
  path: readonly string[],
  fetchImpl: EveProxyFetch = fetch,
  options: EveProxyOptions = {}
) {
  const method = request.method.toUpperCase()
  const headers = removeHeaders(
    new Headers(request.headers),
    REQUEST_HEADERS_TO_REMOVE
  )
  const init: StreamingRequestInit = {
    cache: "no-store",
    headers,
    method,
    redirect: "manual",
  }

  if (options.ownerId) {
    const token = await createDesignerEveToken({
      email: options.userEmail,
      id: options.ownerId,
      name: options.userName,
    })
    headers.set("authorization", `Bearer ${token}`)
  }

  if (method !== "GET" && method !== "HEAD") {
    init.body = request.body
    init.duplex = "half"
  }

  try {
    const upstream = await fetchImpl(createTargetUrl(request, path), init)
    const responseHeaders = removeHeaders(
      new Headers(upstream.headers),
      RESPONSE_HEADERS_TO_REMOVE
    )

    if (!responseHeaders.has("cache-control")) {
      responseHeaders.set("cache-control", "no-store")
    }
    const sessionId = responseHeaders.get("x-eve-session-id")
    if (sessionId && options.ownerId) {
      const { registerDesignerSessionOwner } =
        await import("./auth/session-owner")
      registerDesignerSessionOwner({ ownerId: options.ownerId, sessionId })
    }

    return new Response(upstream.body, {
      headers: responseHeaders,
      status: upstream.status,
      statusText: upstream.statusText,
    })
  } catch (error) {
    console.error("Eve proxy request failed", error)
    return Response.json(
      { error: "The agent service is unavailable." },
      {
        headers: { "cache-control": "no-store" },
        status: 502,
      }
    )
  }
}

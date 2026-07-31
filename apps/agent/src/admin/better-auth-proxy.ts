import { splitSetCookieHeader } from "better-auth/cookies"

import { auth } from "@/lib/auth"

type HeadersWithSetCookie = Headers & {
  getSetCookie?: () => string[]
}

export function copySetCookieHeaders(source: Headers, target: Headers) {
  const getSetCookie = (source as HeadersWithSetCookie).getSetCookie
  const cookies =
    typeof getSetCookie === "function"
      ? getSetCookie.call(source)
      : splitSetCookieHeader(source.get("set-cookie") ?? "")

  for (const cookie of cookies) {
    target.append("set-cookie", cookie)
  }
}

export async function callBetterAuthAdminEndpoint(
  request: Request,
  path: "impersonate-user" | "stop-impersonating",
  body?: unknown
) {
  const url = new URL(`/api/auth/admin/${path}`, request.url)
  const headers = new Headers(request.headers)
  headers.delete("content-length")

  const init: RequestInit = {
    headers,
    method: "POST",
  }
  if (body !== undefined) {
    headers.set("content-type", "application/json")
    init.body = JSON.stringify(body)
  } else {
    headers.delete("content-type")
  }

  return auth.handler(new Request(url, init))
}

export function jsonWithCookies(
  data: unknown,
  source: Response,
  init: ResponseInit = {}
) {
  const headers = new Headers(init.headers)
  headers.set("cache-control", "no-store")
  headers.set("content-type", "application/json")
  copySetCookieHeaders(source.headers, headers)

  return new Response(JSON.stringify(data), {
    ...init,
    headers,
  })
}

export function jsonError(message: string, status: number) {
  return Response.json(
    { error: { message } },
    {
      headers: { "cache-control": "no-store" },
      status,
    }
  )
}

export function parseResponseMessage(text: string, fallback: string) {
  try {
    const value = JSON.parse(text) as { error?: unknown; message?: unknown }
    if (typeof value.message === "string") return value.message
    if (
      value.error &&
      typeof value.error === "object" &&
      "message" in value.error &&
      typeof value.error.message === "string"
    ) {
      return value.error.message
    }
  } catch {
    // Fall through to the text/fallback response.
  }

  return text.trim() || fallback
}

export function sessionIdFromImpersonationPayload(text: string) {
  try {
    const value = JSON.parse(text) as {
      session?: { id?: unknown }
    }
    return typeof value.session?.id === "string" ? value.session.id : null
  } catch {
    return null
  }
}

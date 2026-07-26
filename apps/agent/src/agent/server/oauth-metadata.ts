import { getAuthBaseUrl, getMcpPublicUrl } from "@/lib/auth-env"

const SUPPORTED_SCOPES = [
  "openid",
  "offline_access",
  "designer:read",
  "designer:write",
] as const

export function oauthProtectedResourceResponse() {
  const origin = getAuthBaseUrl()
  return Response.json(
    {
      authorization_servers: [new URL("/api/auth", origin).toString()],
      bearer_methods_supported: ["header"],
      resource: getMcpPublicUrl(),
      scopes_supported: SUPPORTED_SCOPES,
    },
    {
      headers: {
        "access-control-allow-origin": "*",
        "cache-control": "public, max-age=300",
        "content-type": "application/json; charset=utf-8",
      },
    }
  )
}

export function oauthMetadataOptions() {
  return new Response(null, {
    headers: {
      "access-control-allow-headers": "authorization, content-type",
      "access-control-allow-methods": "GET, OPTIONS",
      "access-control-allow-origin": "*",
      "access-control-max-age": "86400",
    },
    status: 204,
  })
}

import { verifyAccessToken } from "better-auth/oauth2"

import { getAuthBaseUrl, getMcpPublicUrl } from "@/lib/auth-env"

type XmcpAuthInfo = {
  clientId: string
  expiresAt?: number
  extra: { userId: string }
  resource: URL
  scopes: string[]
  token: string
}

function tokenScopes(payload: Record<string, unknown>) {
  if (Array.isArray(payload.scopes)) {
    return payload.scopes.filter(
      (scope): scope is string => typeof scope === "string"
    )
  }
  if (typeof payload.scope === "string") {
    return payload.scope.split(/\s+/).filter(Boolean)
  }
  return []
}

export function readMcpAuthMode(
  env: Record<string, string | undefined> = process.env
) {
  return env.MCP_AUTH_MODE?.trim().toLowerCase() === "oauth"
    ? "oauth"
    : "legacy"
}

export async function verifyMcpToken(
  _request: Request,
  bearerToken?: string
): Promise<XmcpAuthInfo | undefined> {
  if (!bearerToken) return undefined

  const authBaseUrl = getAuthBaseUrl()
  const issuer = new URL("/api/auth", authBaseUrl).toString().replace(/\/$/, "")
  const resource = getMcpPublicUrl()
  const payload = await verifyAccessToken(bearerToken, {
    jwksUrl: new URL("/api/auth/jwks", authBaseUrl).toString(),
    scopes: ["designer:read"],
    verifyOptions: {
      audience: resource,
      issuer,
    },
  })
  const userId = typeof payload.sub === "string" ? payload.sub : null
  const clientId =
    typeof payload.client_id === "string"
      ? payload.client_id
      : typeof payload.azp === "string"
        ? payload.azp
        : null
  if (!userId || !clientId) {
    throw new Error("The MCP access token has no user or client identity.")
  }
  const scopes = tokenScopes(payload)
  if (!scopes.includes("designer:read")) {
    throw new Error("The MCP access token is missing designer:read.")
  }

  return {
    clientId,
    ...(typeof payload.exp === "number" ? { expiresAt: payload.exp } : {}),
    extra: { userId },
    resource: new URL(resource),
    scopes,
    token: bearerToken,
  }
}

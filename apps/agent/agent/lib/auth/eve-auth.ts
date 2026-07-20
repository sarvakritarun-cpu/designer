import { SignJWT } from "jose"
import {
  extractBearerToken,
  type AuthFn,
  verifyJwtHmac,
} from "eve/channels/auth"

const ALGORITHM = "HS256" as const
const AUDIENCE = "designer-eve"
const ISSUER = "designer-web"
const TOKEN_TTL = "1m"

function readAuthSecret(env: NodeJS.ProcessEnv = process.env) {
  return env.EVE_INTERNAL_AUTH_SECRET?.trim() || null
}

function secretKey(secret: string) {
  return new TextEncoder().encode(secret)
}

export type DesignerEveUser = {
  id: string
  email?: string | null
  name?: string | null
}

export async function createDesignerEveToken(
  user: DesignerEveUser,
  env: NodeJS.ProcessEnv = process.env
) {
  const secret = readAuthSecret(env)
  if (!secret) {
    throw new Error("EVE_INTERNAL_AUTH_SECRET is not configured.")
  }

  const attributes: Record<string, string> = {}
  if (user.email) attributes.email = user.email
  if (user.name) attributes.name = user.name

  return new SignJWT(attributes)
    .setProtectedHeader({ alg: ALGORITHM, typ: "JWT" })
    .setAudience(AUDIENCE)
    .setExpirationTime(TOKEN_TTL)
    .setIssuedAt()
    .setIssuer(ISSUER)
    .setSubject(user.id)
    .sign(secretKey(secret))
}

export function designerSessionAuth(
  env: NodeJS.ProcessEnv = process.env
): AuthFn<Request> {
  return async (request) => {
    const secret = readAuthSecret(env)
    if (!secret) return null

    const result = await verifyJwtHmac(
      extractBearerToken(request.headers.get("authorization")),
      {
        algorithm: ALGORITHM,
        audiences: [AUDIENCE],
        issuer: ISSUER,
        secret,
      }
    )
    if (!result.ok) return null

    return {
      ...result.sessionAuth,
      authenticator: "designer-session",
      principalType: "user",
    }
  }
}

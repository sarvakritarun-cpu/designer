const LOCAL_AUTH_ORIGINS = [
  "http://127.0.0.1:3001",
  "http://localhost:3001",
] as const

const DEVELOPMENT_AUTH_SECRET =
  "development-better-auth-secret-change-before-production"

const DIRECT_DATABASE_ENV =
  "DATABASE_DIRECT_URL or DATABASE_URL_UNPOOLED" as const

const REQUIRED_PRODUCTION_ENV = [
  "DATABASE_URL",
  DIRECT_DATABASE_ENV,
  "BETTER_AUTH_SECRET",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "RESEND_API_KEY",
  "AUTH_EMAIL_FROM",
  "MCP_PUBLIC_URL",
  "PARTYKIT_TICKET_SIGNING_KEY_CURRENT",
] as const

type AuthEnv = Record<string, string | undefined>

function readTrimmed(name: string, env: AuthEnv) {
  return env[name]?.trim() || undefined
}

function normalizeHttpsOrigin(value: string | undefined) {
  if (!value) return undefined

  return value.startsWith("http://") || value.startsWith("https://")
    ? value
    : `https://${value}`
}

export function getAuthBaseUrl(env: AuthEnv = process.env) {
  const configured = readTrimmed("BETTER_AUTH_URL", env)
  if (configured) return configured

  const vercelUrl = readTrimmed("VERCEL_URL", env)
  const vercelOrigin = normalizeHttpsOrigin(vercelUrl)
  if (vercelOrigin) return vercelOrigin

  return LOCAL_AUTH_ORIGINS[0]
}

export function getMcpPublicUrl(env: AuthEnv = process.env) {
  const configured = readTrimmed("MCP_PUBLIC_URL", env)
  if (configured) return configured.replace(/\/$/, "")
  return new URL("/mcp", getAuthBaseUrl(env)).toString()
}

export function getAuthSecret(env: AuthEnv = process.env) {
  return readTrimmed("BETTER_AUTH_SECRET", env) ?? DEVELOPMENT_AUTH_SECRET
}

export function getAuthTrustedOrigins(env: AuthEnv = process.env) {
  const configured = (readTrimmed("DESIGNER_ALLOWED_ORIGINS", env) ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)

  return [
    ...new Set([getAuthBaseUrl(env), ...configured, ...LOCAL_AUTH_ORIGINS]),
  ]
}

export function getBetterAuthAdminUserIds(env: AuthEnv = process.env) {
  return [
    ...new Set(
      (readTrimmed("BETTER_AUTH_ADMIN_USER_IDS", env) ?? "")
        .split(",")
        .map((userId) => userId.trim())
        .filter(Boolean)
    ),
  ]
}

export function isGoogleAuthConfigured(env: AuthEnv = process.env) {
  return Boolean(
    readTrimmed("GOOGLE_CLIENT_ID", env) &&
    readTrimmed("GOOGLE_CLIENT_SECRET", env)
  )
}

export function getMissingProductionAuthEnv(env: AuthEnv = process.env) {
  const required: readonly string[] = [
    ...REQUIRED_PRODUCTION_ENV,
    ...(env.AGENT_BRIDGE_ROUTING_MODE === "user"
      ? [
          "LEGACY_ROOM_URLS_EXPIRE_AT",
          "PARTYKIT_BRIDGE_SECRET",
          "PARTYKIT_HOST",
        ]
      : []),
  ]
  return required.filter((name) => {
    if (name === DIRECT_DATABASE_ENV) {
      return !(
        readTrimmed("DATABASE_DIRECT_URL", env) ||
        readTrimmed("DATABASE_URL_UNPOOLED", env)
      )
    }

    return !readTrimmed(name, env)
  })
}

export function assertProductionAuthEnv(env: AuthEnv = process.env) {
  if (env.NODE_ENV !== "production") return

  const missing = getMissingProductionAuthEnv(env)
  if (missing.length) {
    throw new Error(
      `Missing required auth environment variables: ${missing.join(", ")}.`
    )
  }
  if (env.AGENT_BRIDGE_ROUTING_MODE === "user") {
    if (env.NEXT_PUBLIC_AGENT_BRIDGE_ROUTING_MODE !== "user") {
      throw new Error(
        "AGENT_BRIDGE_ROUTING_MODE and NEXT_PUBLIC_AGENT_BRIDGE_ROUTING_MODE must both be user."
      )
    }
    if (
      env.MCP_AUTH_MODE !== "oauth" ||
      env.NEXT_PUBLIC_AGENT_BRIDGE_TRANSPORT !== "partykit"
    ) {
      throw new Error(
        "User-scoped editor routing requires MCP_AUTH_MODE=oauth and NEXT_PUBLIC_AGENT_BRIDGE_TRANSPORT=partykit."
      )
    }
    if (!Number.isFinite(Date.parse(env.LEGACY_ROOM_URLS_EXPIRE_AT ?? ""))) {
      throw new Error(
        "LEGACY_ROOM_URLS_EXPIRE_AT must be a valid ISO timestamp."
      )
    }
  }
}

export function getAuthEmailFrom(env: AuthEnv = process.env) {
  return readTrimmed("AUTH_EMAIL_FROM", env) ?? "Sarvakrit <auth@localhost>"
}

export function getResendApiKey(env: AuthEnv = process.env) {
  return readTrimmed("RESEND_API_KEY", env)
}

export function getGoogleClientId(env: AuthEnv = process.env) {
  return readTrimmed("GOOGLE_CLIENT_ID", env) ?? "missing-google-client-id"
}

export function getGoogleClientSecret(env: AuthEnv = process.env) {
  return (
    readTrimmed("GOOGLE_CLIENT_SECRET", env) ?? "missing-google-client-secret"
  )
}

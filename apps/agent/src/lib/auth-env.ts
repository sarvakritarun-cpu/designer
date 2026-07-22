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

export function isGoogleAuthConfigured(env: AuthEnv = process.env) {
  return Boolean(
    readTrimmed("GOOGLE_CLIENT_ID", env) &&
    readTrimmed("GOOGLE_CLIENT_SECRET", env)
  )
}

export function getMissingProductionAuthEnv(env: AuthEnv = process.env) {
  return REQUIRED_PRODUCTION_ENV.filter((name) => {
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

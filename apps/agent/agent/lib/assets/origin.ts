const LOCAL_ORIGINS = new Set([
  "http://127.0.0.1:3001",
  "http://localhost:3001",
])

function normalizeHttpsOrigin(value: string | undefined) {
  const trimmed = value?.trim()
  if (!trimmed) return undefined

  return trimmed.startsWith("http://") || trimmed.startsWith("https://")
    ? trimmed
    : `https://${trimmed}`
}

function configuredOrigins(env: NodeJS.ProcessEnv = process.env) {
  const configured = env.DESIGNER_ALLOWED_ORIGINS?.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)
  const authOrigin = env.BETTER_AUTH_URL?.trim()
  const vercelOrigin = normalizeHttpsOrigin(env.VERCEL_URL)

  return [
    ...(authOrigin ? [authOrigin] : []),
    ...(vercelOrigin ? [vercelOrigin] : []),
    ...(configured ?? []),
    ...LOCAL_ORIGINS,
  ]
}

function matchesConfiguredOrigin(origin: string, pattern: string) {
  if (!pattern.includes("*")) return origin === pattern

  try {
    const parsedOrigin = new URL(origin)
    const match = pattern.match(/^(https?):\/\/([a-z0-9.-]*)\*([a-z0-9.-]+)$/i)
    if (!match) return false
    const [, protocol, hostnamePrefix, hostnameSuffix] = match
    if (!protocol || hostnamePrefix === undefined || !hostnameSuffix) {
      return false
    }

    return (
      parsedOrigin.origin === origin &&
      parsedOrigin.protocol === `${protocol}:` &&
      parsedOrigin.hostname.length >
        hostnamePrefix.length + hostnameSuffix.length &&
      parsedOrigin.hostname.startsWith(hostnamePrefix) &&
      parsedOrigin.hostname.endsWith(hostnameSuffix)
    )
  } catch {
    return false
  }
}

export function isAllowedAssetRequest(
  request: Request,
  env: NodeJS.ProcessEnv = process.env
) {
  const fetchSite = request.headers.get("sec-fetch-site")
  if (fetchSite === "cross-site") {
    return false
  }

  const origin = request.headers.get("origin")
  if (!origin) {
    return true
  }

  return configuredOrigins(env).some((pattern) =>
    matchesConfiguredOrigin(origin, pattern)
  )
}

export function rejectDisallowedAssetRequest(request: Request) {
  if (isAllowedAssetRequest(request)) {
    return null
  }

  return Response.json(
    { error: "This asset request origin is not allowed." },
    { status: 403 }
  )
}

const DEFAULT_LOCAL_ORIGINS = ["http://127.0.0.1:3001", "http://localhost:3001"]

function configuredOrigins(value: string | undefined) {
  const origins = value
    ?.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)
  return origins?.length ? origins : DEFAULT_LOCAL_ORIGINS
}

export function isAllowedOrigin(
  origin: string | null,
  configured: string | undefined
) {
  if (!origin) return false
  return configuredOrigins(configured).some((allowed) => {
    if (!allowed.startsWith("*.")) return origin === allowed

    try {
      const actual = new URL(origin)
      const suffix = allowed.slice(1)
      return actual.hostname.endsWith(suffix)
    } catch {
      return false
    }
  })
}

async function digest(value: string) {
  return new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value))
  )
}

export async function secretsMatch(actual: string, expected: string) {
  if (!actual || !expected) return false
  const [actualDigest, expectedDigest] = await Promise.all([
    digest(actual),
    digest(expected),
  ])
  let difference = actualDigest.length ^ expectedDigest.length
  for (let index = 0; index < actualDigest.length; index += 1) {
    difference |= actualDigest[index]! ^ expectedDigest[index]!
  }
  return difference === 0
}

export async function hashRoomId(roomId: string) {
  const bytes = await digest(roomId)
  return Array.from(bytes.slice(0, 6), (byte) =>
    byte.toString(16).padStart(2, "0")
  ).join("")
}

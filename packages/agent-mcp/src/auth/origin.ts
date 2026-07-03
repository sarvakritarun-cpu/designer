export function isLocalOrigin(origin: string | null | undefined) {
  if (!origin) {
    return false
  }
  try {
    const url = new URL(origin)
    return url.hostname === "localhost" || url.hostname === "127.0.0.1"
  } catch {
    return false
  }
}

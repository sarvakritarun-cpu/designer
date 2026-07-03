export function hasBridgeAuthToken(
  token: string | null | undefined
): token is string {
  return typeof token === "string" && token.length > 0
}

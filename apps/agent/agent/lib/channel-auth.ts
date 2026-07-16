import type { AuthFn } from "eve/channels/auth"

export function mvpAnonymousAuth(
  anonymousAuth: AuthFn<Request>,
  env: Record<string, string | undefined> = process.env
): AuthFn<Request> {
  return (request) =>
    env.EVE_ALLOW_ANONYMOUS?.trim() === "true" ? anonymousAuth(request) : null
}

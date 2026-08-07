import { oauthProviderAuthServerMetadata } from "@better-auth/oauth-provider"

import { auth } from "@/lib/auth"

export const GET = oauthProviderAuthServerMetadata(auth, {
  headers: {
    "access-control-allow-origin": "*",
    "cache-control": "public, max-age=300",
  },
})

export function OPTIONS() {
  return new Response(null, {
    headers: {
      "access-control-allow-methods": "GET, OPTIONS",
      "access-control-allow-origin": "*",
      "access-control-max-age": "86400",
    },
    status: 204,
  })
}

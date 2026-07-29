import type { Metadata } from "next"
import { eq } from "drizzle-orm"

import { AuthShell } from "@/auth/AuthShell"
import { OAuthConsentForm } from "@/auth/OAuthConsentForm"
import { oauthClient } from "@/db/auth-schema"
import { db } from "@/db/client"
import { getAuthBaseUrl } from "@/lib/auth-env"
import { requirePageAuth } from "@/lib/auth-server"

export const metadata: Metadata = {
  title: "Authorize MCP client | Sarvakrit Designer",
  robots: { follow: false, index: false },
}

const authorizationIssuer = new URL("/api/auth", getAuthBaseUrl())
  .toString()
  .replace(/\/$/, "")

function requestedScopes(value: string | string[] | undefined) {
  const raw = Array.isArray(value) ? value.join(" ") : (value ?? "")
  return [...new Set(raw.split(/\s+/).filter(Boolean))]
}

export default async function OAuthConsentPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  await requirePageAuth()
  const query = await searchParams
  const clientId = Array.isArray(query.client_id)
    ? query.client_id[0]
    : query.client_id
  const scopes = requestedScopes(query.scope)
  const [client] = clientId
    ? await db
        .select({ name: oauthClient.name })
        .from(oauthClient)
        .where(eq(oauthClient.clientId, clientId))
        .limit(1)
    : []

  if (!clientId || !client) {
    return (
      <AuthShell
        subtitle="The requesting application could not be verified."
        title="Invalid authorization request"
      >
        <p className="text-ui-control text-destructive">
          Return to your MCP client and start the connection again.
        </p>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      subtitle={`${client.name?.trim() || "An MCP application"} wants to connect to your account.`}
      title="Allow design access?"
    >
      <OAuthConsentForm issuer={authorizationIssuer} scopes={scopes} />
    </AuthShell>
  )
}

"use client"

import { useState } from "react"

import { Button } from "@workspace/ui/components/button"

import { authClient } from "@/lib/auth-client"

export function authorizationRedirectWithIssuer(
  redirectUrl: string,
  issuer: string
) {
  const url = new URL(redirectUrl)
  url.searchParams.set("iss", issuer)
  return url.toString()
}

export function OAuthConsentForm({
  issuer,
  scopes,
}: {
  issuer: string
  scopes: readonly string[]
}) {
  const [pending, setPending] = useState<"allow" | "deny" | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function decide(accept: boolean) {
    setPending(accept ? "allow" : "deny")
    setError(null)
    const result = await authClient.oauth2.consent({
      accept,
      scope: accept ? scopes.join(" ") : undefined,
    })
    if (result.error) {
      setError(result.error.message ?? "Unable to complete authorization.")
      setPending(null)
      return
    }
    const redirectUrl = result.data?.url
    if (redirectUrl) {
      window.location.assign(
        authorizationRedirectWithIssuer(redirectUrl, issuer)
      )
      return
    }
    setError("The authorization server did not return a redirect.")
    setPending(null)
  }

  return (
    <div className="space-y-4">
      <ul className="space-y-2 rounded-xl border border-editor-border bg-editor-panel p-4 text-ui-control">
        {scopes.includes("designer:read") && (
          <li>View connected designs and inspect their canvas content.</li>
        )}
        {scopes.includes("designer:write") && (
          <li>Create, update and delete objects in the active design.</li>
        )}
        {scopes.includes("offline_access") && (
          <li>Stay connected until you revoke this application.</li>
        )}
      </ul>
      {error && <p className="text-ui-control text-destructive">{error}</p>}
      <div className="flex gap-3">
        <Button
          className="flex-1"
          disabled={pending !== null}
          onClick={() => void decide(true)}
          type="button"
        >
          {pending === "allow" ? "Allowing…" : "Allow"}
        </Button>
        <Button
          className="flex-1"
          disabled={pending !== null}
          onClick={() => void decide(false)}
          type="button"
          variant="outline"
        >
          {pending === "deny" ? "Denying…" : "Deny"}
        </Button>
      </div>
    </div>
  )
}

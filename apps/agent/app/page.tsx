import { getSessionCookie } from "better-auth/cookies"
import { headers } from "next/headers"

import { MarketingPage } from "@/marketing/MarketingPage"
import { DocumentDashboardPage } from "@/documents/DocumentDashboardPage"
import { getSessionOrNull } from "@/lib/auth-server"
import { getDocumentStorageMode } from "@/storage/r2"

export default async function Page() {
  const requestHeaders = await headers()
  const isAuthenticated = Boolean(getSessionCookie(requestHeaders))
  const session = isAuthenticated ? await getSessionOrNull() : null
  if (session && getDocumentStorageMode() !== "indexeddb") {
    return <DocumentDashboardPage user={session.user} />
  }
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    applicationCategory: "DesignApplication",
    description:
      "Create editable YouTube thumbnails, social media posts, story graphics, and digital ads with AI.",
    name: "Sarvakrit Designer",
    operatingSystem: "Web",
    url: "https://designer.sarvakrit.com",
  }

  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        type="application/ld+json"
      />
      <MarketingPage isAuthenticated={isAuthenticated} />
    </>
  )
}

import { getSessionCookie } from "better-auth/cookies"
import { headers } from "next/headers"

import { MarketingPage } from "@/marketing/MarketingPage"

export default async function Page() {
  const isAuthenticated = Boolean(getSessionCookie(await headers()))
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

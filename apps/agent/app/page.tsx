import { MarketingPage } from "@/marketing/MarketingPage"
import { SITE_DESCRIPTION } from "@/marketing/content"

const structuredData = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  applicationCategory: "DesignApplication",
  description: SITE_DESCRIPTION,
  name: "Sarvakrit Designer",
  operatingSystem: "Web",
  url: "https://designer.sarvakrit.com",
}

export default async function Page() {
  // Spelled out rather than imported from lib/features so the build can drop the
  // dashboard, and its scripts, from this page. See next.config.ts.
  if (process.env.NEXT_PUBLIC_DESIGNER_ACCOUNTS_AND_AI === "1") {
    const { signedInDashboard } =
      await import("@/documents/signed-in-dashboard")
    const dashboard = await signedInDashboard()
    if (dashboard) return dashboard
  }

  return (
    <>
      <script
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        type="application/ld+json"
      />
      <MarketingPage />
    </>
  )
}

import type { MetadataRoute } from "next"

const siteUrl = "https://designer.sarvakrit.com"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      allow: "/",
      disallow: [
        "/api/",
        "/design",
        "/forgot-password",
        "/reset-password",
        "/sign-in",
        "/sign-up",
        "/verify-email",
      ],
      userAgent: "*",
    },
    sitemap: `${siteUrl}/sitemap.xml`,
  }
}

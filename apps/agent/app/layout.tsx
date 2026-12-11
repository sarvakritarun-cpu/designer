import type { ReactNode } from "react"
import type { Metadata, Viewport } from "next"
import localFont from "next/font/local"

import "@workspace/ui/globals.css"
import { SITE_DESCRIPTION, SITE_TITLE } from "@/marketing/content"

const geistSans = localFont({
  display: "swap",
  fallback: ["Arial", "sans-serif"],
  preload: true,
  src: "./fonts/geist-variable.woff2",
  variable: "--font-geist-sans",
  weight: "100 900",
})

const geistMono = localFont({
  display: "swap",
  fallback: ["ui-monospace", "monospace"],
  preload: false,
  src: "./fonts/geist-mono-variable.woff2",
  variable: "--font-geist-mono",
  weight: "100 900",
})

const metadataBase = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? new URL(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`)
  : process.env.VERCEL_URL
    ? new URL(`https://${process.env.VERCEL_URL}`)
    : process.env.NODE_ENV === "production"
      ? new URL("https://designer.sarvakrit.com")
      : new URL("http://127.0.0.1:3001")

const ogImageUrl = "/og.png?v=20261211"

export const metadata: Metadata = {
  metadataBase,
  title: SITE_TITLE,
  applicationName: "Sarvakrit Designer",
  authors: [{ name: "Sarvakrit" }],
  description: SITE_DESCRIPTION,
  keywords: [
    "online graphic design editor",
    "YouTube thumbnail maker",
    "social media post designer",
    "digital ad creator",
    "Sarvakrit Designer",
  ],
  robots: "index, follow",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon-96x96.png", type: "image/png", sizes: "96x96" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
  manifest: "/site.webmanifest",
  openGraph: {
    type: "website",
    siteName: "Sarvakrit",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [
      {
        url: ogImageUrl,
        width: 1200,
        height: 630,
        alt: SITE_TITLE,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [ogImageUrl],
  },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f5f4" },
    { media: "(prefers-color-scheme: dark)", color: "#0f0f0f" },
  ],
}

const themeInitScript = `
(() => {
  const storedTheme = window.localStorage.getItem("theme");
  const theme = ["light", "dark", "system"].includes(storedTheme)
    ? storedTheme
    : "system";
  const resolvedTheme =
    theme === "system"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light"
      : theme;

  document.documentElement.classList.add(resolvedTheme);
  document.documentElement.dataset.theme = resolvedTheme;
  document.documentElement.style.colorScheme = resolvedTheme;
})();
`

export default async function RootLayout({
  children,
}: {
  children: ReactNode
}) {
  // Reads the session, which would stop public pages being prerendered. Spelled
  // out, as in app/page.tsx, so the build can drop it.
  let impersonationBanner: ReactNode = null
  if (process.env.NEXT_PUBLIC_DESIGNER_ACCOUNTS_AND_AI === "1") {
    const { ImpersonationBanner } = await import("@/admin/ImpersonationBanner")
    impersonationBanner = <ImpersonationBanner />
  }

  return (
    <html
      className={`${geistSans.variable} ${geistMono.variable}`}
      lang="en"
      suppressHydrationWarning
    >
      <body>
        {/* Runs before anything paints, so a dark page never flashes light. */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        {impersonationBanner}
        {children}
      </body>
    </html>
  )
}

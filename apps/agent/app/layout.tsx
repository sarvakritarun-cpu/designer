import type { ReactNode } from "react"
import type { Metadata, Viewport } from "next"

import "@workspace/ui/globals.css"

const metadataBase = process.env.VERCEL_URL
  ? new URL(`https://${process.env.VERCEL_URL}`)
  : new URL("http://127.0.0.1:3001")

export const metadata: Metadata = {
  metadataBase,
  title: "Sarvakrit Designer | AI Canvas Editor",
  applicationName: "Sarvakrit Designer",
  authors: [{ name: "Sarvakrit" }],
  description:
    "An AI-assisted canvas editor for creating and refining designs with precise visual controls and local-first persistence.",
  keywords: [
    "AI design editor",
    "canvas editor",
    "vector design",
    "visual editor",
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
    title: "Sarvakrit Designer | AI Canvas Editor",
    description:
      "Create and refine designs with an AI-assisted canvas, precise visual controls, and local-first persistence.",
    images: [{ url: "/logo.png", alt: "Sarvakrit Designer logo" }],
  },
  twitter: {
    card: "summary",
    title: "Sarvakrit Designer | AI Canvas Editor",
    description:
      "Create and refine designs with an AI-assisted canvas, precise visual controls, and local-first persistence.",
    images: [{ url: "/logo.png", alt: "Sarvakrit Designer logo" }],
  },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f4ed" },
    { media: "(prefers-color-scheme: dark)", color: "#151413" },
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

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>{children}</body>
    </html>
  )
}

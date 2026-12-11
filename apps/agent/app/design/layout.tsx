import type { Metadata } from "next"
import type { ReactNode } from "react"

export const metadata: Metadata = {
  title: "Editor | Sarvakrit Designer",
  description: "Design thumbnails, social posts and ads in your browser.",
  robots: {
    follow: false,
    index: false,
  },
}

export default function DesignLayout({ children }: { children: ReactNode }) {
  return children
}

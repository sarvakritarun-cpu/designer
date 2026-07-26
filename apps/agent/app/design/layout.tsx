import type { Metadata } from "next"
import type { ReactNode } from "react"

export const metadata: Metadata = {
  title: "Designer canvas | Sarvakrit",
  description: "Create and refine editable graphics with Designer AI.",
  robots: {
    follow: false,
    index: false,
  },
}

export default function DesignLayout({ children }: { children: ReactNode }) {
  return children
}

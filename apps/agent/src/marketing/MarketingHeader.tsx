import Image from "next/image"
import Link from "next/link"

import { StartLink } from "./StartLink"

const NAV_LINKS = [
  { href: "#features", label: "Features" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#faq", label: "FAQ" },
] as const

export function MarketingHeader() {
  return (
    <header className="mk-header">
      <div className="mk-container flex h-16 items-center justify-between gap-6">
        <div className="flex items-center gap-10">
          <Link
            aria-label="Sarvakrit Designer home"
            className="mk-label flex items-center gap-2.5"
            href="/"
          >
            <Image
              alt=""
              className="size-7 rounded-full"
              height={28}
              src="/logo.png"
              width={28}
            />
            Sarvakrit Designer
          </Link>
          <nav aria-label="Main" className="hidden items-center gap-7 md:flex">
            {NAV_LINKS.map(({ href, label }) => (
              <a className="mk-link" href={href} key={href}>
                {label}
              </a>
            ))}
          </nav>
        </div>
        <StartLink />
      </div>
    </header>
  )
}

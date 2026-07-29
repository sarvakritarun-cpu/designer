import Image from "next/image"
import Link from "next/link"

export function MarketingHeader({
  isAuthenticated,
}: {
  isAuthenticated: boolean
}) {
  return (
    <header className="absolute inset-x-0 top-0 z-50">
      <div className="flex h-[4.5rem] w-full items-center justify-between px-[1.125rem]">
        <Link
          aria-label="Sarvakrit Designer home"
          className="flex items-center gap-2.5 rounded-full border border-transparent py-1 pr-3 pl-1 font-marketing text-sm font-medium transition-colors hover:border-marketing-hairline hover:bg-card focus-visible:border-foreground/25 focus-visible:ring-2 focus-visible:ring-foreground/20 focus-visible:outline-none"
          href="/"
        >
          <Image
            alt=""
            aria-hidden="true"
            className="size-8 rounded-full"
            height={32}
            priority
            src="/logo.png"
            width={32}
          />
          Sarvakrit Designer
        </Link>

        <Link
          className="inline-flex h-9 min-w-[5.25rem] items-center justify-center rounded-full bg-[#1c1c1c] px-5 font-marketing text-xs font-medium text-white transition-transform hover:scale-[1.03] focus-visible:ring-2 focus-visible:ring-foreground/30 focus-visible:outline-none active:scale-[0.98]"
          href={isAuthenticated ? "/design" : "/sign-in"}
        >
          {isAuthenticated ? "Open Designer" : "Login"}
        </Link>
      </div>
    </header>
  )
}

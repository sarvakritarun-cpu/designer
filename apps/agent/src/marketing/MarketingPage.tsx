import Image from "next/image"

import { HeroDesignerDemo } from "./HeroDesignerDemo"
import { MarketingFeaturesBento } from "./MarketingFeaturesBento"
import { MarketingHeader } from "./MarketingHeader"

function MarketingContainer({
  children,
  className = "",
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={`mx-auto w-full max-w-7xl px-5 sm:px-8 ${className}`}>
      {children}
    </div>
  )
}

export function MarketingPage({
  isAuthenticated,
}: {
  isAuthenticated: boolean
}) {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      <a
        className="fixed top-2 left-2 z-[60] -translate-y-20 rounded-lg bg-primary px-4 py-2 font-marketing text-sm text-primary-foreground focus:translate-y-0"
        href="#main-content"
      >
        Skip to content
      </a>
      <MarketingHeader isAuthenticated={isAuthenticated} />
      <main id="main-content">
        <section
          className="relative overflow-hidden border-b border-marketing-hairline"
          id="product"
        >
          <MarketingContainer className="relative max-w-[73.125rem] pt-[6.35rem] pb-10 sm:pt-[6.4rem] sm:pb-11">
            <div className="mx-auto text-center">
              <p className="mx-auto flex h-[3.4rem] w-fit min-w-[15.75rem] items-center justify-center rounded-full border border-foreground px-8 font-marketing text-[clamp(1.3rem,2.35vw,1.9rem)] leading-none font-semibold tracking-[-0.025em]">
                AI-Powered
              </p>
              <h1 className="mt-5 font-marketing text-[clamp(3.25rem,5vw,4rem)] leading-none font-bold tracking-[-0.055em] text-foreground">
                Graphic Design
              </h1>
            </div>
            <div className="mt-[3.45rem]">
              <HeroDesignerDemo />
            </div>
          </MarketingContainer>
        </section>

        <section
          className="scroll-mt-20 border-b border-marketing-hairline py-20 sm:py-28"
          id="features"
        >
          <MarketingContainer>
            <MarketingFeaturesBento />
          </MarketingContainer>
        </section>
      </main>

      <footer className="border-t border-marketing-hairline py-8">
        <MarketingContainer className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <Image
              alt=""
              aria-hidden="true"
              className="size-8 rounded-lg"
              height={32}
              src="/logo.png"
              width={32}
            />
            <div>
              <p className="font-marketing text-sm font-semibold">
                Sarvakrit Designer
              </p>
              <p className="font-marketing text-xs text-muted-foreground">
                Your AI graphic designer.
              </p>
            </div>
          </div>
          <p className="font-marketing text-xs text-muted-foreground">
            © {new Date().getFullYear()} Sarvakrit. All rights reserved.
          </p>
        </MarketingContainer>
      </footer>
    </div>
  )
}

import Image from "next/image"

import { STEPS } from "./content"
import heroDark from "./images/hero-dark.webp"
import heroLight from "./images/hero-light.webp"
import "./marketing.css"
import { MarketingFaq } from "./MarketingFaq"
import { MarketingFeatures } from "./MarketingFeatures"
import { MarketingHeader } from "./MarketingHeader"
import { StartLink } from "./StartLink"
import { ThemedImage } from "./ThemedImage"

function Hero() {
  return (
    <section className="mk-line overflow-clip border-b pt-16 pb-16 md:pt-24 md:pb-24">
      <div className="mk-container">
        <h1 className="mk-display max-w-[24ch]">
          Design posts, thumbnails, and ads in your browser
        </h1>
        <p className="mk-lead mt-6 max-w-[34rem]">
          Draw shapes, set type, add photos, and export when you’re done.
          There’s nothing to install and no account to create.
        </p>
        <div className="mt-8 flex flex-wrap gap-2.5">
          <StartLink />
          <a className="mk-button mk-button-outline" href="#how-it-works">
            See how it works
          </a>
        </div>

        <div className="mk-stage mt-14 md:mt-20">
          <div aria-hidden="true" className="mk-glow mk-glow-hero" />
          <div className="mk-frame">
            <ThemedImage
              alt="The Designer editor with a story, a thumbnail, and a square post for a night market on the canvas"
              className="h-auto w-full"
              dark={heroDark}
              light={heroLight}
              priority
              sizes="(min-width: 83rem) 1280px, 100vw"
            />
          </div>
        </div>
      </div>
    </section>
  )
}

function HowItWorks() {
  return (
    <section className="mk-line border-t" id="how-it-works">
      <div className="mk-container mk-section">
        <h2 className="mk-headline">How it works</h2>
        <ol className="mt-12 grid gap-x-12 gap-y-10 sm:grid-cols-3">
          {STEPS.map(({ body, title }, index) => (
            <li key={title}>
              <p aria-hidden="true" className="mk-index">
                0{index + 1}
              </p>
              <h3 className="mk-label mt-3 text-lg">{title}</h3>
              <p className="mk-body mt-2">{body}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function Faq() {
  return (
    <section className="mk-line border-t" id="faq">
      <div className="mk-container mk-section grid gap-x-18 gap-y-10 lg:grid-cols-[26rem_minmax(0,1fr)]">
        <h2 className="mk-headline">Questions</h2>
        <MarketingFaq />
      </div>
    </section>
  )
}

function Closing() {
  return (
    <section className="mk-line relative z-0 overflow-clip border-t">
      <div aria-hidden="true" className="mk-glow mk-glow-closing" />
      <div className="mk-container flex flex-col items-center py-28 text-center md:pt-40 md:pb-36">
        <h2 className="mk-headline">Your canvas is ready</h2>
        <p className="mk-body mt-4">Open it and make something.</p>
        <StartLink className="mt-9" />
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="mk-line border-t py-8">
      <div className="mk-container flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="mk-label flex items-center gap-2.5">
          <Image
            alt=""
            className="size-7 rounded-full"
            height={28}
            src="/logo.png"
            width={28}
          />
          Sarvakrit Designer
        </p>
        <p className="mk-link">
          © {new Date().getFullYear()} Sarvakrit. All rights reserved.
        </p>
      </div>
    </footer>
  )
}

export function MarketingPage() {
  return (
    <div className="mk">
      <a
        className="mk-button mk-button-primary fixed top-3 left-3 z-[60] -translate-y-20 focus:translate-y-0"
        href="#main-content"
      >
        Skip to content
      </a>
      <MarketingHeader />
      <main id="main-content">
        <Hero />
        <MarketingFeatures />
        <HowItWorks />
        <Faq />
        <Closing />
      </main>
      <Footer />
    </div>
  )
}

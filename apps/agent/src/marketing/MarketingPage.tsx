import Image from "next/image"
import Link from "next/link"
import {
  ArrowRight,
  Check,
  Download,
  ImageIcon,
  Layers3,
  MessageSquareText,
  MousePointer2,
  RectangleHorizontal,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Square,
  Type,
} from "lucide-react"

import { GRAPHIC_DESIGN_FORMAT_PRESETS } from "@workspace/agent-contracts"
import { buttonVariants } from "@workspace/ui/components/button"
import { Text } from "@workspace/ui/components/text"

import { ThemeProvider } from "@/components/theme-provider"

import { MarketingFaq } from "./MarketingFaq"
import { MarketingHeader } from "./MarketingHeader"

const HOW_IT_WORKS = [
  {
    body: "Pick YouTube, square social, story, landscape ad, or let Auto understand your prompt.",
    icon: RectangleHorizontal,
    number: "01",
    title: "Choose a format",
  },
  {
    body: "Share the message, audience, visual direction, and any images you want to use.",
    icon: MessageSquareText,
    number: "02",
    title: "Describe the graphic",
  },
  {
    body: "Designer AI builds a complete composition directly on your editable canvas.",
    icon: Sparkles,
    number: "03",
    title: "Let AI design it",
  },
  {
    body: "Ask for focused revisions or adjust every layer yourself, then export at full size.",
    icon: MousePointer2,
    number: "04",
    title: "Refine and export",
  },
] as const

const USE_CASES = [
  {
    copy: "Bold, high-contrast covers designed to make one compelling idea clear at feed size.",
    format: "1280 × 720",
    title: "YouTube thumbnails",
  },
  {
    copy: "Polished announcements, launches, offers, and thought-leadership graphics for the feed.",
    format: "1080 × 1080",
    title: "Social posts",
  },
  {
    copy: "Vertical graphics with safe composition zones for stories, reel covers, and mobile campaigns.",
    format: "1080 × 1920",
    title: "Stories and reels",
  },
  {
    copy: "Focused promotional graphics with a clear benefit, offer, and action for campaign placements.",
    format: "1200 × 628",
    title: "Digital ads",
  },
] as const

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

function SectionEyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="mb-5 font-marketing text-xs font-semibold tracking-[0.18em] text-muted-foreground uppercase">
      {children}
    </p>
  )
}

function ProductPreview() {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-editor-border bg-editor-canvas p-2 shadow-editor-panel sm:p-3">
      <div className="flex h-10 items-center gap-2 rounded-t-2xl border-b border-editor-border bg-editor-panel px-3 text-editor-text">
        <span className="size-2.5 rounded-full bg-editor-window-close" />
        <span className="size-2.5 rounded-full bg-editor-window-minimize" />
        <span className="size-2.5 rounded-full bg-editor-window-maximize" />
        <span className="ml-2 font-marketing text-xs font-medium text-editor-text-muted">
          YouTube launch thumbnail
        </span>
        <span className="ml-auto rounded-full bg-agent-create/10 px-2 py-1 font-marketing text-[0.65rem] font-semibold text-agent-create">
          Editable
        </span>
      </div>
      <div className="grid min-h-[27rem] gap-2 bg-editor-canvas p-2 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="flex min-h-0 items-center justify-center overflow-hidden rounded-2xl bg-editor-surface p-5">
          <div className="group relative aspect-video w-full max-w-3xl overflow-hidden rounded-xl border border-editor-border bg-editor-panel shadow-editor-panel">
            <Image
              alt="Japan travel photograph used in an editable YouTube thumbnail"
              className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
              fill
              loading="lazy"
              quality={65}
              sizes="(min-width: 1024px) 65vw, 92vw"
              src="/media/work/oliver-castle.webp"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-primary/95 via-primary/55 to-transparent" />
            <div className="absolute inset-y-0 left-0 flex w-[62%] flex-col justify-center p-[7%] text-primary-foreground">
              <span className="mb-3 w-fit rounded-full bg-agent-create px-3 py-1 font-marketing text-[clamp(0.55rem,1.2vw,0.8rem)] font-bold tracking-[0.14em] uppercase">
                Travel secrets
              </span>
              <span className="font-marketing text-[clamp(1.5rem,4.5vw,4.25rem)] leading-[0.9] font-extrabold tracking-[-0.06em]">
                JAPAN&apos;S
                <br />
                HIDDEN GEM
              </span>
              <span className="mt-4 font-marketing text-[clamp(0.6rem,1.3vw,1rem)] font-semibold text-primary-foreground/78">
                The place every photographer misses
              </span>
            </div>
            <div className="absolute right-[5%] bottom-[7%] rounded-full border border-primary-foreground/25 bg-primary/70 px-3 py-1.5 font-marketing text-[clamp(0.55rem,1vw,0.75rem)] font-bold text-primary-foreground backdrop-blur">
              1280 × 720
            </div>
          </div>
        </div>
        <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-editor-border bg-editor-panel text-editor-text">
          <div className="flex h-11 items-center gap-2 border-b border-editor-border px-4">
            <Sparkles className="size-4 text-agent-create" />
            <span className="font-marketing text-xs font-semibold">
              Designer AI
            </span>
            <span className="ml-auto size-2 rounded-full bg-agent-export" />
          </div>
          <div className="flex flex-1 flex-col gap-3 p-4">
            <div className="ml-auto max-w-[88%] rounded-xl rounded-br-sm bg-editor-control-active px-3 py-2 font-marketing text-xs leading-5">
              Create a bold YouTube thumbnail about hidden places in Japan.
            </div>
            <div className="space-y-2 rounded-xl border border-editor-border bg-editor-surface p-3">
              <div className="flex items-center gap-2 font-marketing text-xs font-medium">
                <Check className="size-3.5 text-agent-export" />
                Built 1280 × 720 canvas
              </div>
              <div className="flex items-center gap-2 font-marketing text-xs text-editor-text-muted">
                <Type className="size-3.5" />
                Added editable headline
              </div>
              <div className="flex items-center gap-2 font-marketing text-xs text-editor-text-muted">
                <ImageIcon className="size-3.5" />
                Placed focal image
              </div>
              <div className="flex items-center gap-2 font-marketing text-xs text-editor-text-muted">
                <Layers3 className="size-3.5" />
                Reviewed visual hierarchy
              </div>
            </div>
            <div className="mt-auto rounded-xl border border-editor-border bg-editor-control p-3">
              <p className="font-marketing text-xs text-editor-text-muted">
                Describe a change…
              </p>
              <div className="mt-5 flex items-center justify-between">
                <span className="rounded-full bg-editor-panel px-2 py-1 font-marketing text-[0.65rem] text-editor-text-muted">
                  YouTube
                </span>
                <span className="grid size-7 place-items-center rounded-full bg-editor-text text-editor-panel">
                  <ArrowRight className="size-3.5" />
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function FeatureSection({
  body,
  capabilities,
  eyebrow,
  heading,
  preview,
  reverse = false,
}: {
  body: string
  capabilities: readonly string[]
  eyebrow: string
  heading: string
  preview: React.ReactNode
  reverse?: boolean
}) {
  return (
    <div
      className={`grid items-center gap-12 py-20 lg:grid-cols-2 lg:gap-20 ${
        reverse ? "lg:[&>*:first-child]:order-2" : ""
      }`}
    >
      <div>
        <SectionEyebrow>{eyebrow}</SectionEyebrow>
        <Text className="max-w-xl text-balance" variant="section">
          {heading}
        </Text>
        <Text
          className="mt-6 max-w-lg leading-8"
          tone="muted"
          variant="body-large"
        >
          {body}
        </Text>
        <ul className="mt-8 grid gap-3 sm:grid-cols-2">
          {capabilities.map((capability) => (
            <li
              className="flex items-center gap-2 font-marketing text-sm text-muted-foreground"
              key={capability}
            >
              <Check className="size-4 text-agent-create" />
              {capability}
            </li>
          ))}
        </ul>
      </div>
      <div>{preview}</div>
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
      <ThemeProvider>
        <MarketingHeader isAuthenticated={isAuthenticated} />
      </ThemeProvider>
      <main id="main-content">
        <section
          className="relative overflow-hidden border-b border-marketing-hairline"
          id="product"
        >
          <MarketingContainer className="relative pt-20 pb-16 sm:pt-28 lg:pt-36">
            <div className="mx-auto max-w-5xl text-center">
              <Text as="h1" variant="display" className="text-balance">
                Create scroll-stopping graphics from a simple prompt.
              </Text>
              <Text
                className="mx-auto mt-7 max-w-2xl leading-8 text-balance"
                tone="muted"
                variant="body-large"
              >
                Design YouTube thumbnails, social posts, stories, and ads with
                AI—then refine every element on an editable canvas.
              </Text>
              <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
                <Link
                  className={buttonVariants({ size: "marketing-pill" })}
                  href="/design"
                >
                  {isAuthenticated ? "Open Designer" : "Start designing"}
                  <ArrowRight data-icon="inline-end" />
                </Link>
                <Link
                  className={buttonVariants({
                    size: "marketing-pill",
                    variant: "outline",
                  })}
                  href="#how-it-works"
                >
                  See how it works
                </Link>
              </div>
              <p className="mt-5 font-marketing text-xs text-muted-foreground">
                Four production-ready formats. Every result stays editable.
              </p>
            </div>
            <div className="mt-16 lg:mt-20">
              <ProductPreview />
            </div>
          </MarketingContainer>
        </section>

        <section className="border-b border-marketing-hairline py-20 sm:py-28">
          <MarketingContainer>
            <p className="mx-auto max-w-5xl text-center font-marketing text-[clamp(2rem,5vw,4.75rem)] leading-[1.05] font-semibold tracking-[-0.05em]">
              From idea to publish-ready graphic—
              <span className="text-muted-foreground">
                without starting from a blank canvas.
              </span>
            </p>
          </MarketingContainer>
        </section>

        <section
          className="scroll-mt-20 border-b border-marketing-hairline py-20 sm:py-28"
          id="how-it-works"
        >
          <MarketingContainer>
            <div className="max-w-3xl">
              <SectionEyebrow>How it works</SectionEyebrow>
              <Text className="text-balance" variant="section">
                A complete graphic in four clear steps.
              </Text>
            </div>
            <div className="mt-14 grid gap-px overflow-hidden rounded-3xl border border-marketing-hairline bg-marketing-hairline md:grid-cols-2 xl:grid-cols-4">
              {HOW_IT_WORKS.map((step) => (
                <article className="bg-card p-6 sm:p-8" key={step.number}>
                  <div className="flex items-center justify-between">
                    <span className="font-marketing text-xs font-semibold text-muted-foreground">
                      {step.number}
                    </span>
                    <span className="grid size-10 place-items-center rounded-xl bg-muted text-foreground">
                      <step.icon className="size-4" />
                    </span>
                  </div>
                  <Text className="mt-12" variant="card-title" weight="medium">
                    {step.title}
                  </Text>
                  <Text className="mt-3 leading-7" tone="muted" variant="body">
                    {step.body}
                  </Text>
                </article>
              ))}
            </div>
          </MarketingContainer>
        </section>

        <section className="border-b border-marketing-hairline">
          <MarketingContainer>
            <FeatureSection
              body="Share the message, audience, visual direction, and any product or subject imagery. Designer AI turns that brief into one focused composition instead of making you assemble a template."
              capabilities={[
                "Natural-language creative briefs",
                "Image and brand references",
                "Purpose-built graphic workflows",
                "Visible design progress",
              ]}
              eyebrow="Creative brief"
              heading="Brief it like a designer."
              preview={
                <div className="rounded-3xl border border-marketing-hairline bg-marketing-well p-5 sm:p-8">
                  <div className="rounded-2xl border border-editor-border bg-editor-panel p-4 shadow-editor-panel">
                    <div className="flex items-center gap-2 border-b border-editor-border pb-3 font-marketing text-xs font-semibold text-editor-text">
                      <MessageSquareText className="size-4 text-agent-create" />
                      Creative brief
                    </div>
                    <div className="mt-4 rounded-xl bg-editor-control px-4 py-4 font-marketing text-sm leading-6 text-editor-text">
                      Create a high-energy YouTube thumbnail for a video about
                      hidden photo spots in Japan. Make the location feel
                      cinematic and keep the headline under five words.
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {["YouTube", "Bold", "Travel", "High contrast"].map(
                        (tag) => (
                          <span
                            className="rounded-full border border-editor-border bg-editor-surface px-2.5 py-1 font-marketing text-xs text-editor-text-muted"
                            key={tag}
                          >
                            {tag}
                          </span>
                        )
                      )}
                    </div>
                  </div>
                </div>
              }
            />
            <div className="h-px bg-marketing-hairline" />
            <FeatureSection
              body="AI creates the first version, but it never traps the result in one flat image. Typography, shapes, imagery, color, effects, and layout stay available for exact adjustments."
              capabilities={[
                "Editable text and layers",
                "Precise canvas controls",
                "Native-size export",
                "Manual and AI refinement",
              ]}
              eyebrow="Editable canvas"
              heading="AI speed without giving up control."
              preview={
                <div className="grid grid-cols-[minmax(0,1fr)_8rem] gap-3 rounded-3xl border border-marketing-hairline bg-marketing-well p-4 sm:grid-cols-[minmax(0,1fr)_11rem] sm:p-6">
                  <div className="aspect-square rounded-2xl bg-agent-create/15 p-5">
                    <div className="flex h-full flex-col justify-between rounded-xl border border-agent-create/20 bg-card p-5">
                      <span className="font-marketing text-xs font-bold tracking-wider text-agent-create uppercase">
                        New collection
                      </span>
                      <span className="font-marketing text-3xl leading-none font-extrabold tracking-[-0.05em] sm:text-5xl">
                        MADE
                        <br />
                        TO MOVE
                      </span>
                      <span className="font-marketing text-xs text-muted-foreground">
                        Launching Friday · 09:00
                      </span>
                    </div>
                  </div>
                  <div className="space-y-2 rounded-2xl border border-editor-border bg-editor-panel p-3">
                    {[
                      [Type, "Headline"],
                      [ImageIcon, "Product"],
                      [Square, "Accent"],
                      [Layers3, "Background"],
                    ].map(([Icon, label]) => {
                      const LayerIcon = Icon as typeof Type
                      return (
                        <div
                          className="flex items-center gap-2 rounded-lg bg-editor-control px-2 py-2 font-marketing text-xs text-editor-text"
                          key={label as string}
                        >
                          <LayerIcon className="size-3.5 text-editor-text-muted" />
                          <span className="truncate">{label as string}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              }
              reverse
            />
          </MarketingContainer>
        </section>

        <section
          className="scroll-mt-20 border-b border-marketing-hairline py-20 sm:py-28"
          id="formats"
        >
          <MarketingContainer>
            <div className="max-w-3xl">
              <SectionEyebrow>Production formats</SectionEyebrow>
              <Text className="text-balance" variant="section">
                Built for the places your content appears.
              </Text>
              <Text
                className="mt-6 max-w-2xl leading-8"
                tone="muted"
                variant="body-large"
              >
                Select a preset or let Auto understand the channel from your
                prompt. Every new graphic starts at the correct production
                dimensions.
              </Text>
            </div>
            <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {GRAPHIC_DESIGN_FORMAT_PRESETS.map((format) => (
                <article
                  className="group rounded-3xl border border-marketing-hairline bg-card p-5 transition-colors hover:bg-muted/60"
                  key={format.id}
                >
                  <div className="flex h-48 items-center justify-center rounded-2xl bg-marketing-well p-6">
                    <div
                      className="max-h-full max-w-full border border-agent-create/30 bg-agent-create/15 shadow-editor-panel transition-transform duration-300 group-hover:scale-[1.03]"
                      style={{
                        aspectRatio: `${format.width} / ${format.height}`,
                        height:
                          format.height > format.width ? "100%" : undefined,
                        width:
                          format.width >= format.height ? "100%" : undefined,
                      }}
                    />
                  </div>
                  <Text className="mt-5" variant="card-title" weight="medium">
                    {format.label}
                  </Text>
                  <p className="mt-2 font-marketing text-sm text-muted-foreground">
                    {format.width} × {format.height} · {format.aspectRatio}
                  </p>
                </article>
              ))}
            </div>
          </MarketingContainer>
        </section>

        <section className="border-b border-marketing-hairline">
          <MarketingContainer>
            <FeatureSection
              body="Ask for a stronger headline, larger subject, higher contrast, different image, clearer call to action, or a more dramatic composition. Designer AI edits the graphic already on your canvas."
              capabilities={[
                "Focused revisions",
                "Existing-frame awareness",
                "Dimensions preserved",
                "Manual edits protected",
              ]}
              eyebrow="Focused revisions"
              heading="Change one thing without starting over."
              preview={
                <div className="rounded-3xl border border-marketing-hairline bg-marketing-well p-5 sm:p-8">
                  <div className="space-y-3 rounded-2xl border border-editor-border bg-editor-panel p-4 shadow-editor-panel">
                    {[
                      "Make the headline shorter and more dramatic",
                      "Increase contrast behind the subject",
                      "Keep the layout, but use the new product image",
                    ].map((request, index) => (
                      <div
                        className={`flex items-center gap-3 rounded-xl px-3 py-3 font-marketing text-sm ${
                          index === 0
                            ? "bg-editor-control-active text-editor-text"
                            : "bg-editor-control text-editor-text-muted"
                        }`}
                        key={request}
                      >
                        <RefreshCw className="size-4 shrink-0" />
                        {request}
                      </div>
                    ))}
                  </div>
                </div>
              }
            />
          </MarketingContainer>
        </section>

        <section className="border-b border-marketing-hairline py-20 sm:py-28">
          <MarketingContainer>
            <div className="max-w-3xl">
              <SectionEyebrow>Use cases</SectionEyebrow>
              <Text className="text-balance" variant="section">
                One AI graphic designer. Four everyday jobs.
              </Text>
            </div>
            <div className="mt-14 grid gap-px overflow-hidden rounded-3xl border border-marketing-hairline bg-marketing-hairline md:grid-cols-2">
              {USE_CASES.map((useCase, index) => (
                <article className="bg-card p-7 sm:p-10" key={useCase.title}>
                  <div className="flex items-start justify-between gap-4">
                    <span className="font-marketing text-xs font-semibold text-muted-foreground">
                      0{index + 1}
                    </span>
                    <span className="rounded-full border border-marketing-hairline px-3 py-1 font-marketing text-xs text-muted-foreground">
                      {useCase.format}
                    </span>
                  </div>
                  <Text className="mt-16" variant="subheading">
                    {useCase.title}
                  </Text>
                  <Text
                    className="mt-4 max-w-lg leading-7"
                    tone="muted"
                    variant="body"
                  >
                    {useCase.copy}
                  </Text>
                </article>
              ))}
            </div>
          </MarketingContainer>
        </section>

        <section className="border-b border-marketing-hairline py-20 sm:py-28">
          <MarketingContainer>
            <div className="grid gap-10 overflow-hidden rounded-3xl border border-marketing-hairline bg-marketing-well p-7 sm:p-10 lg:grid-cols-[1fr_1.2fr] lg:p-14">
              <div>
                <SectionEyebrow>Your working document</SectionEyebrow>
                <Text className="max-w-lg text-balance" variant="section">
                  Saved locally. Ready when you return.
                </Text>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-marketing-hairline bg-card p-6">
                  <span className="grid size-11 place-items-center rounded-xl bg-agent-create/12 text-agent-create">
                    <Download className="size-5" />
                  </span>
                  <Text className="mt-8" variant="card-title" weight="medium">
                    Browser-based persistence
                  </Text>
                  <Text className="mt-3 leading-7" tone="muted" variant="body">
                    Your current document is saved in your browser while you
                    work.
                  </Text>
                </div>
                <div className="rounded-2xl border border-marketing-hairline bg-card p-6">
                  <span className="grid size-11 place-items-center rounded-xl bg-agent-export/12 text-agent-export">
                    <ShieldCheck className="size-5" />
                  </span>
                  <Text className="mt-8" variant="card-title" weight="medium">
                    Built-in recovery
                  </Text>
                  <Text className="mt-3 leading-7" tone="muted" variant="body">
                    A previous recovery copy helps protect your work when a
                    stored document cannot open normally.
                  </Text>
                </div>
              </div>
            </div>
          </MarketingContainer>
        </section>

        <section
          className="scroll-mt-20 border-b border-marketing-hairline py-20 sm:py-28"
          id="faq"
        >
          <MarketingContainer>
            <div className="grid gap-12 lg:grid-cols-[0.7fr_1.3fr] lg:gap-20">
              <div>
                <SectionEyebrow>FAQ</SectionEyebrow>
                <Text className="text-balance" variant="section">
                  Questions, answered.
                </Text>
                <Text
                  className="mt-5 max-w-sm leading-7"
                  tone="muted"
                  variant="body"
                >
                  Everything you need to know before creating your first
                  graphic.
                </Text>
              </div>
              <MarketingFaq />
            </div>
          </MarketingContainer>
        </section>

        <section className="relative overflow-hidden py-24 sm:py-36">
          <MarketingContainer className="relative text-center">
            <Text className="mx-auto max-w-4xl text-balance" variant="section">
              Your next graphic starts with a sentence.
            </Text>
            <Text
              className="mx-auto mt-6 max-w-2xl leading-8"
              tone="muted"
              variant="body-large"
            >
              Choose a format, describe the idea, and let your AI graphic
              designer bring it to life.
            </Text>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <Link
                className={buttonVariants({ size: "marketing-pill" })}
                href="/design"
              >
                {isAuthenticated ? "Open Designer" : "Start designing"}
                <ArrowRight data-icon="inline-end" />
              </Link>
              {!isAuthenticated ? (
                <Link
                  className={buttonVariants({
                    size: "marketing-pill",
                    variant: "outline",
                  })}
                  href="/sign-in"
                >
                  Sign in
                </Link>
              ) : null}
            </div>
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

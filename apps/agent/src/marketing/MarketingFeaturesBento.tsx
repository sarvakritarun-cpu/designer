import {
  Bot,
  Check,
  Component,
  Frame,
  ImageIcon,
  Layers3,
  LayoutTemplate,
  Megaphone,
  MonitorPlay,
  MousePointer2,
  Palette,
  PlugZap,
  SwatchBook,
  WandSparkles,
  Workflow,
  type LucideIcon,
} from "lucide-react"
import StackIcon from "tech-stack-icons"

import { Text } from "@workspace/ui/components/text"

import {
  MARKETING_AGENT_INTEGRATIONS,
  MARKETING_BENTO_FEATURES,
} from "./MarketingFeaturesBentoContent"

function AgentLogo({ icon, label }: { icon: string; label: string }) {
  return (
    <figure className="group/agent relative z-10 flex w-16 min-w-0 flex-col items-center gap-2 sm:w-auto">
      <span className="grid size-12 place-items-center rounded-2xl border border-editor-border bg-white p-2.5 shadow-editor-panel transition-transform duration-500 group-hover/agent:-translate-y-1 sm:size-14 sm:p-3">
        <StackIcon className="size-full" name={icon} variant="light" />
      </span>
      <figcaption className="max-w-full truncate font-marketing text-[0.58rem] font-medium text-muted-foreground sm:text-[0.64rem]">
        {label}
      </figcaption>
    </figure>
  )
}

function AgentConnectionsArtwork() {
  return (
    <div
      aria-label="Claude, Codex, Cursor, GitHub Copilot and OpenCode connected through MCP"
      className="relative mt-8 flex min-h-48 flex-1 flex-col justify-center overflow-hidden rounded-2xl border border-editor-border bg-editor-surface p-4 sm:p-5"
      role="img"
    >
      <div className="pointer-events-none absolute top-[5.15rem] right-[10%] left-[10%] hidden h-px bg-editor-border sm:block" />
      <div className="pointer-events-none absolute top-[5.15rem] left-1/2 hidden h-12 w-px -translate-x-1/2 bg-editor-border sm:block" />

      <div className="flex flex-wrap justify-center gap-x-4 gap-y-3 sm:grid sm:grid-cols-5 sm:gap-4">
        {MARKETING_AGENT_INTEGRATIONS.map((agent) => (
          <AgentLogo {...agent} key={agent.label} />
        ))}
      </div>

      <div className="relative mx-auto mt-8 flex items-center gap-2 rounded-full border border-editor-border bg-editor-panel px-3 py-1.5 font-marketing text-[0.62rem] font-semibold text-editor-text shadow-editor-panel">
        <PlugZap className="size-3.5" />
        MCP connection
      </div>
    </div>
  )
}

const CREATIVE_SKILLS = [
  {
    icon: MonitorPlay,
    label: "Thumbnail design",
    meta: "16:9 · Feed-aware",
  },
  {
    icon: Megaphone,
    label: "Product campaign",
    meta: "Multi-frame · On-brand",
  },
  {
    icon: LayoutTemplate,
    label: "Social creative",
    meta: "Post · Story · Reel",
  },
] as const

function CreativeSkillsArtwork() {
  return (
    <div
      aria-hidden="true"
      className="relative mt-8 flex min-h-64 flex-1 flex-col justify-center gap-2.5"
    >
      <div className="absolute top-0 right-2 flex items-center gap-1.5 rounded-full border border-editor-border bg-editor-surface px-2.5 py-1 font-marketing text-[0.58rem] font-semibold text-editor-text shadow-editor-panel">
        <WandSparkles className="size-3" />
        Skill library
      </div>
      {CREATIVE_SKILLS.map(({ icon: SkillIcon, label, meta }, index) => (
        <div
          className="flex items-center gap-3 rounded-2xl border border-editor-border bg-editor-surface p-3 shadow-editor-panel transition-transform duration-500 group-hover:-translate-y-1"
          key={label}
          style={{ transitionDelay: `${index * 45}ms` }}
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-editor-control text-editor-text-muted">
            <SkillIcon className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="font-marketing text-xs font-semibold">{label}</p>
            <p className="mt-0.5 truncate font-marketing text-[0.58rem] text-muted-foreground">
              {meta}
            </p>
          </div>
          <span className="ml-auto grid size-6 shrink-0 place-items-center rounded-full bg-editor-control text-editor-text-muted">
            <Check className="size-3" />
          </span>
        </div>
      ))}
    </div>
  )
}

function DesignSystemArtwork() {
  return (
    <div
      aria-hidden="true"
      className="relative mt-8 flex min-h-48 flex-1 items-center justify-center"
    >
      <div className="w-full rounded-2xl border border-editor-border bg-editor-surface p-4 shadow-editor-panel transition-transform duration-500 group-hover:-translate-y-2">
        <div className="flex items-center gap-2 border-b border-editor-border pb-3">
          <span className="grid size-8 place-items-center rounded-xl bg-editor-control text-editor-text-muted">
            <SwatchBook className="size-4" />
          </span>
          <div>
            <p className="font-marketing text-xs font-semibold">
              Acme brand system
            </p>
            <p className="font-marketing text-[0.56rem] text-muted-foreground">
              Synced with your agent
            </p>
          </div>
          <span className="ml-auto size-2 rounded-full bg-editor-text-muted" />
        </div>

        <div className="mt-3 grid grid-cols-[1fr_auto] gap-3">
          <div>
            <p className="font-marketing text-[0.56rem] font-semibold text-muted-foreground uppercase">
              Brand colors
            </p>
            <div className="mt-2 flex gap-1.5">
              <span className="h-8 flex-1 rounded-lg bg-[#ff5f35]" />
              <span className="h-8 flex-1 rounded-lg bg-[#574cff]" />
              <span className="h-8 flex-1 rounded-lg bg-[#141414] dark:bg-[#f4f1e9]" />
            </div>
          </div>
          <div>
            <p className="font-marketing text-[0.56rem] font-semibold text-muted-foreground uppercase">
              Type
            </p>
            <span className="mt-2 grid size-8 place-items-center rounded-lg border border-editor-border bg-editor-control font-marketing text-sm font-bold">
              Aa
            </span>
          </div>
        </div>

        <div className="mt-3 flex items-center gap-2 rounded-xl bg-editor-control px-3 py-2">
          <Component className="size-3.5 text-editor-text-muted" />
          <span className="font-marketing text-[0.6rem] font-medium">
            Components, spacing and layout rules included
          </span>
        </div>
      </div>
    </div>
  )
}

function AgentCanvasArtwork() {
  return (
    <div
      aria-hidden="true"
      className="relative mt-8 flex min-h-48 flex-1 items-center justify-center"
    >
      <div className="relative w-[72%] max-w-52 rounded-2xl border border-editor-border bg-editor-surface p-3 shadow-editor-panel transition-transform duration-500 group-hover:-translate-y-2">
        <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-editor-control p-4">
          <span className="absolute top-[15%] right-[12%] size-20 rounded-full bg-editor-text-muted/35" />
          <span className="absolute right-[17%] bottom-[12%] h-24 w-12 rotate-12 rounded-lg bg-editor-focus/70" />
          <span className="absolute bottom-[16%] left-[12%] font-marketing text-xl leading-[0.9] font-extrabold tracking-[-0.06em]">
            REAL
            <br />
            LAYERS
          </span>
          <span className="absolute inset-3 border border-editor-focus">
            <i className="absolute -top-1 -left-1 size-2 border border-editor-focus bg-editor-surface" />
            <i className="absolute -top-1 -right-1 size-2 border border-editor-focus bg-editor-surface" />
            <i className="absolute -bottom-1 -left-1 size-2 border border-editor-focus bg-editor-surface" />
            <i className="absolute -right-1 -bottom-1 size-2 border border-editor-focus bg-editor-surface" />
          </span>
        </div>
      </div>
      <div className="absolute right-[2%] bottom-4 space-y-1.5 rounded-xl border border-editor-border bg-editor-surface p-2 shadow-editor-panel transition-transform duration-500 group-hover:translate-x-1">
        {[ImageIcon, Layers3, Frame].map((LayerIcon, index) => (
          <span
            className="flex size-7 items-center justify-center rounded-lg bg-editor-control text-editor-text-muted"
            key={index}
          >
            <LayerIcon className="size-3.5" />
          </span>
        ))}
      </div>
    </div>
  )
}

function HumanAgentArtwork() {
  return (
    <div
      aria-hidden="true"
      className="relative mt-8 flex min-h-48 flex-1 flex-col justify-center gap-2.5"
    >
      <div className="mr-10 flex items-center gap-2.5 rounded-2xl rounded-bl-sm border border-editor-border bg-editor-surface px-3 py-2.5 shadow-editor-panel transition-transform duration-500 group-hover:-translate-y-1">
        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-editor-control text-editor-text-muted">
          <MousePointer2 className="size-3.5" />
        </span>
        <span className="font-marketing text-[0.65rem] font-medium">
          You refine the composition
        </span>
      </div>
      <div className="ml-10 flex items-center gap-2.5 rounded-2xl rounded-br-sm bg-primary px-3 py-2.5 text-primary-foreground transition-transform duration-500 group-hover:-translate-y-2">
        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary-foreground/10">
          <Bot className="size-3.5" />
        </span>
        <span className="font-marketing text-[0.65rem] font-medium">
          Agent continues from your edits
        </span>
      </div>
      <div className="mt-2 flex items-center gap-2 self-center rounded-full border border-editor-border bg-editor-surface px-3 py-1.5 font-marketing text-[0.62rem] font-semibold text-editor-text shadow-editor-panel">
        <Workflow className="size-3.5" />
        Context and layers preserved
      </div>
    </div>
  )
}

function FeatureCard({
  artwork,
  className,
  icon: Icon,
  title,
}: {
  artwork: React.ReactNode
  className: string
  icon: LucideIcon
  title: string
}) {
  return (
    <article
      className={`group flex min-h-[22rem] flex-col overflow-hidden rounded-3xl border border-editor-border bg-editor-panel p-5 text-editor-text sm:p-6 ${className}`}
    >
      <div className="flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-editor-border bg-editor-control text-editor-text-muted">
          <Icon className="size-4" />
        </span>
        <Text variant="card-title" weight="semibold">
          {title}
        </Text>
      </div>
      {artwork}
    </article>
  )
}

const featureArtwork = [
  <AgentConnectionsArtwork key="agent-connections" />,
  <CreativeSkillsArtwork key="creative-skills" />,
  <DesignSystemArtwork key="design-system" />,
  <AgentCanvasArtwork key="agent-canvas" />,
  <HumanAgentArtwork key="human-agent" />,
] as const

const featureIcons = [
  PlugZap,
  WandSparkles,
  Palette,
  Layers3,
  Workflow,
] as const

const featureStyles = [
  {
    className: "md:col-span-2 lg:col-span-8",
  },
  {
    className: "lg:col-span-4",
  },
  {
    className: "lg:col-span-4",
  },
  {
    className: "lg:col-span-4",
  },
  {
    className: "lg:col-span-4",
  },
] as const

export function MarketingFeaturesBento() {
  return (
    <div className="overflow-hidden rounded-[2rem] border border-editor-border bg-editor-surface p-3 sm:p-4 lg:p-5">
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-12">
        {MARKETING_BENTO_FEATURES.map((feature, index) => (
          <FeatureCard
            {...feature}
            {...featureStyles[index]}
            artwork={featureArtwork[index]}
            icon={featureIcons[index]}
            key={feature.title}
          />
        ))}
      </div>
    </div>
  )
}

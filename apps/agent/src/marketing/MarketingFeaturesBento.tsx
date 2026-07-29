import {
  ArrowDownToLine,
  ImageIcon,
  Layers3,
  MessageSquareText,
  MousePointer2,
  RectangleHorizontal,
  Sparkles,
} from "lucide-react"

import { Text } from "@workspace/ui/components/text"

function PromptArtwork() {
  return (
    <div
      aria-hidden="true"
      className="relative mt-8 min-h-56 flex-1 overflow-hidden"
    >
      <div className="absolute top-5 left-[8%] w-[44%] -rotate-3 rounded-2xl border border-marketing-hairline bg-popover p-3 shadow-editor-panel transition-transform duration-500 group-hover:-translate-y-2 group-hover:-rotate-6">
        <div className="aspect-[4/3] rounded-xl bg-agent-create/12 p-3">
          <div className="flex h-full flex-col justify-between rounded-lg bg-primary p-3 text-primary-foreground">
            <span className="text-[0.5rem] font-semibold tracking-[0.2em] text-agent-create uppercase">
              New release
            </span>
            <span className="font-marketing text-lg leading-[0.9] font-extrabold tracking-[-0.06em] sm:text-2xl">
              MAKE
              <br />
              IT BOLD
            </span>
            <span className="h-1 w-8 rounded-full bg-agent-create" />
          </div>
        </div>
      </div>

      <div className="absolute top-0 left-[36%] z-10 w-[44%] rotate-2 rounded-2xl border border-marketing-hairline bg-popover p-3 shadow-editor-panel transition-transform duration-500 group-hover:-translate-y-3 group-hover:rotate-0">
        <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-agent-edit/14">
          <span className="absolute top-4 left-4 size-14 rounded-full bg-agent-review/80" />
          <span className="absolute right-3 bottom-3 h-20 w-10 rotate-12 rounded-lg bg-agent-edit/80" />
          <span className="absolute bottom-4 left-4 font-marketing text-sm leading-none font-extrabold tracking-[-0.04em]">
            IDEAS
            <br />
            IN MOTION
          </span>
        </div>
      </div>

      <div className="absolute top-7 right-[2%] w-[38%] rotate-6 rounded-2xl border border-marketing-hairline bg-popover p-3 shadow-editor-panel transition-transform duration-500 group-hover:-translate-y-1 group-hover:rotate-3">
        <div className="flex aspect-[4/3] flex-col justify-between rounded-xl bg-agent-export/14 p-3">
          <Sparkles className="size-5 text-agent-export" />
          <span className="font-marketing text-base leading-none font-bold tracking-[-0.04em]">
            READY
            <br />
            TO SHARE
          </span>
        </div>
      </div>
    </div>
  )
}

function EditableArtwork() {
  return (
    <div
      aria-hidden="true"
      className="relative mt-8 flex min-h-56 flex-1 items-center justify-center"
    >
      <div className="relative w-[72%] max-w-52 rounded-2xl border border-marketing-hairline bg-popover p-3 shadow-editor-panel transition-transform duration-500 group-hover:-translate-y-2">
        <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-agent-edit/12 p-4">
          <span className="absolute top-[15%] right-[12%] size-20 rounded-full bg-agent-review/75" />
          <span className="absolute right-[17%] bottom-[12%] h-24 w-12 rotate-12 rounded-lg bg-agent-edit/75" />
          <span className="absolute bottom-[16%] left-[12%] font-marketing text-xl leading-[0.9] font-extrabold tracking-[-0.06em]">
            EVERY
            <br />
            LAYER
          </span>
          <span className="absolute inset-3 border border-agent-edit/55">
            <i className="absolute -top-1 -left-1 size-2 border border-agent-edit bg-popover" />
            <i className="absolute -top-1 -right-1 size-2 border border-agent-edit bg-popover" />
            <i className="absolute -bottom-1 -left-1 size-2 border border-agent-edit bg-popover" />
            <i className="absolute -right-1 -bottom-1 size-2 border border-agent-edit bg-popover" />
          </span>
        </div>
      </div>
      <div className="absolute right-[2%] bottom-5 space-y-1.5 rounded-xl border border-marketing-hairline bg-popover p-2 shadow-editor-panel transition-transform duration-500 group-hover:translate-x-1">
        {[ImageIcon, Layers3, RectangleHorizontal].map((Icon, index) => (
          <span
            className="flex size-7 items-center justify-center rounded-lg bg-editor-control text-editor-text-muted"
            key={index}
          >
            <Icon className="size-3.5" />
          </span>
        ))}
      </div>
    </div>
  )
}

function FormatsArtwork() {
  return (
    <div
      aria-hidden="true"
      className="relative mt-8 flex min-h-40 flex-1 items-end justify-center gap-3 overflow-hidden px-2"
    >
      <div className="flex aspect-[16/10] w-[45%] items-center justify-center rounded-xl border border-marketing-hairline bg-popover shadow-editor-panel transition-transform duration-500 group-hover:-translate-y-2">
        <span className="rounded-full bg-primary px-2.5 py-1 font-marketing text-[0.58rem] font-semibold text-primary-foreground">
          16:9
        </span>
      </div>
      <div className="flex aspect-square w-[31%] items-center justify-center rounded-xl border border-marketing-hairline bg-popover shadow-editor-panel transition-transform duration-500 group-hover:-translate-y-4">
        <span className="rounded-full bg-primary px-2.5 py-1 font-marketing text-[0.58rem] font-semibold text-primary-foreground">
          1:1
        </span>
      </div>
      <div className="flex aspect-[9/16] w-[21%] items-center justify-center rounded-xl border border-marketing-hairline bg-popover shadow-editor-panel transition-transform duration-500 group-hover:-translate-y-1">
        <span className="rounded-full bg-primary px-2 py-1 font-marketing text-[0.55rem] font-semibold text-primary-foreground">
          9:16
        </span>
      </div>
    </div>
  )
}

function RevisionArtwork() {
  return (
    <div
      aria-hidden="true"
      className="mt-8 flex min-h-40 flex-1 flex-col justify-end gap-2"
    >
      <div className="mr-8 rounded-2xl rounded-bl-sm border border-marketing-hairline bg-popover px-3 py-2.5 font-marketing text-xs text-muted-foreground shadow-editor-panel transition-transform duration-500 group-hover:-translate-y-1">
        Make the headline more dramatic
      </div>
      <div className="ml-8 rounded-2xl rounded-br-sm bg-primary px-3 py-2.5 font-marketing text-xs text-primary-foreground transition-transform duration-500 group-hover:-translate-y-2">
        Updating the selected design…
      </div>
      <div className="mt-2 flex items-center gap-2 self-center rounded-full border border-agent-review/30 bg-popover px-3 py-1.5 font-marketing text-[0.65rem] font-medium text-agent-review shadow-editor-panel">
        <MousePointer2 className="size-3" />
        Layout preserved
      </div>
    </div>
  )
}

function ExportArtwork() {
  return (
    <div
      aria-hidden="true"
      className="relative mt-8 flex min-h-40 flex-1 items-end justify-center"
    >
      <div className="absolute top-2 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full border border-marketing-hairline bg-popover px-3 py-1.5 font-marketing text-[0.65rem] font-medium shadow-editor-panel transition-transform duration-500 group-hover:-translate-y-1">
        <ArrowDownToLine className="size-3 text-agent-export" />
        Full-size export
      </div>
      <div className="grid w-full grid-cols-2 gap-2">
        {[
          ["Square post", "1080 × 1080"],
          ["Thumbnail", "1280 × 720"],
        ].map(([label, dimensions], index) => (
          <div
            className={`rounded-2xl border border-marketing-hairline bg-popover p-3 shadow-editor-panel transition-transform duration-500 ${
              index === 0
                ? "group-hover:-translate-y-2"
                : "group-hover:-translate-y-3"
            }`}
            key={label}
          >
            <div
              className={`mb-3 bg-agent-export/18 ${
                index === 0 ? "aspect-square w-10" : "aspect-video w-16"
              }`}
            />
            <p className="font-marketing text-[0.65rem] font-semibold">
              {label}
            </p>
            <p className="mt-0.5 font-marketing text-[0.58rem] text-muted-foreground">
              {dimensions}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}

function FeatureCard({
  accentClass,
  artwork,
  className,
  description,
  icon: Icon,
  title,
}: {
  accentClass: string
  artwork: React.ReactNode
  className: string
  description: string
  icon: typeof Sparkles
  title: string
}) {
  return (
    <article
      className={`group flex min-h-[22rem] flex-col overflow-hidden rounded-3xl border border-marketing-hairline p-5 sm:p-6 ${className}`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`grid size-9 shrink-0 place-items-center rounded-xl border border-current/10 bg-popover/75 ${accentClass}`}
        >
          <Icon className="size-4" />
        </span>
        <div>
          <Text variant="card-title" weight="semibold">
            {title}
          </Text>
          <Text
            className="mt-1.5 max-w-md leading-6"
            tone="muted"
            variant="body"
          >
            {description}
          </Text>
        </div>
      </div>
      {artwork}
    </article>
  )
}

export function MarketingFeaturesBento() {
  return (
    <div className="overflow-hidden rounded-[2rem] border border-marketing-hairline bg-popover p-3 sm:p-4 lg:p-5">
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-12">
        <FeatureCard
          accentClass="text-agent-create"
          artwork={<PromptArtwork />}
          className="bg-agent-create/10 md:col-span-2 lg:col-span-8"
          description="Turn a short creative brief into a complete composition with hierarchy, color and a clear message."
          icon={MessageSquareText}
          title="Prompt to complete design"
        />
        <FeatureCard
          accentClass="text-agent-edit"
          artwork={<EditableArtwork />}
          className="bg-agent-edit/10 lg:col-span-4"
          description="Select, move and refine every generated element instead of receiving one flattened image."
          icon={Layers3}
          title="Everything stays editable"
        />
        <FeatureCard
          accentClass="text-agent-review"
          artwork={<FormatsArtwork />}
          className="bg-agent-review/10 lg:col-span-4"
          description="Begin at the correct dimensions for social posts, stories, thumbnails and ads."
          icon={RectangleHorizontal}
          title="Made for every format"
        />
        <FeatureCard
          accentClass="text-foreground"
          artwork={<RevisionArtwork />}
          className="bg-marketing-well lg:col-span-4"
          description="Ask for one focused change while the existing composition and your manual edits stay intact."
          icon={MousePointer2}
          title="Revise with a sentence"
        />
        <FeatureCard
          accentClass="text-agent-export"
          artwork={<ExportArtwork />}
          className="bg-agent-export/10 lg:col-span-4"
          description="Finish on the editable canvas, then export at the dimensions selected for the job."
          icon={ArrowDownToLine}
          title="Ready for production"
        />
      </div>
    </div>
  )
}

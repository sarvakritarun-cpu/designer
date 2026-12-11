# Typography, colour and layout

[Design index](../../DESIGN.md). `…` abbreviates `apps/desktop-app/src/components/global`.
Use semantic tokens from `packages/ui/src/styles/theme.css`; component APIs live
in `packages/ui/src/components/`.

## Typography

- All text renders through `Text` (`@serplens/ui/text`) or a primitive that wraps it. Body is `sm` (13px), micro is `xs` (12px).
- Labels and headers are `weight='medium'`; body is `normal`.
- `mono` is for figures and codes. A figure is a number shown on its own (stat, count, score, position, price) together with any unit, currency or cadence that belongs to it (`89ms`, `$199.99`, `/mo/user`, `200`); a code is an identifier read character by character (HTTP status, version, key, tag or field name). Anything read as words stays in the sans: URLs, emails, dates, labels, and any phrase where a noun counts the figure (`3 visits`, `48 URLs`), with `numeric` only when those figures need to align. Mono is wider; in a dense panel it earns its room only where alignment or exact reading matters.
- `Text` inherits its colour: a coloured parent (button, badge, menu item, tooltip) tints its own label. Reach the de-emphasis ladder through `tone`; use `tone='foreground'` only to reset deliberately inside a tinted parent.
- Line-height comes from the size token; never a `leading-*` class on `Text`. Single-line truncation is the `truncate` prop, which also carries the `min-w-0` a flex child needs to shrink.
- NEVER arbitrary type values (`text-[11px]`, `leading-[18px]`). If the step you need isn't a token, add it to `theme.css` (rung 5).
- Known debt: existing panels carry inline `text-[11px]` from before a matching token existed. Don't copy it into new work; the follow-up is a `2xs` step or promoting those rows to `xs`.

`Text` currently supports sizes `xs`, `sm` (default), `base`, `lg`, `2xl`, and
`3xl`; weights are `normal` (default) and `medium`. `mono` includes tabular numerals;
`numeric` aligns digits without changing the font. Omitted `tone` inherits colour.
See [primitive status](primitive-status.md) before relying on APIs from open PRs.

## Wrapped text links

Put `Text` around a text-only `Link`, so the element creating the line boxes owns
the typography and the anchor inherits it. An inline `Text as='span'` inside a
larger unstyled anchor changes the glyph size without shrinking the surrounding
line boxes; wrapped 12px text can then retain a 24px line step.

```tsx
<Text as='div' variant='xs' tone='muted' className='break-all'>
	<Link variant='text' href={url} target='_blank' rel='noreferrer'>
		{url}
	</Link>
</Text>
```

Use this for a displayed URL, not as a blanket rule for buttons or rich linked
cards. Keep colour on the outer Text so the anchor's hover/focus colour can inherit
to its content. Check a real wrapped value: its line step should match the owning
Text size token (currently 16px for `xs`), without a call-site `leading-*` override.

## Colour & status

- Text de-emphasis is a three-step ladder reached through `Text`'s `tone`: `muted` (labels, secondary), `text-muted-foreground-icon` (icons), `subtle` (tertiary, trailing metadata). Status text is also a `tone` (`success` · `warning` · `info` · `destructive`), never a colour class. Pick by role, not by eye.
- Status is `info` / `success` / `warning` / `destructive`, each with foreground and surface companions. **`warning` is the amber** — `score-caution` is legacy; don't add new usages. The former visual `linked` colour is `info`; domain states may still be named `linked` when that is what the data means.
- Score/status → colour mapping goes through the shared maps (`…/content-panel/ui/status.ts`, `StatusDot`, `ScoreRing`). NEVER hardcode thresholds or ad-hoc colour ternaries.
- `StatusDot` is the semantic status-marker contract. Its default signal halo belongs beside visible status text in dense rows and tables; use `variant='icon'` when a standalone or consequential marker must communicate through shape as well as colour, and give it an `aria-label` when no visible label carries the meaning. Use its `size` axis in compact chrome and never override its geometry at the call site. Presence and active-work indicators are a different pattern and may pulse; static result status never animates.
- One fact gets one status signal. A `StatusDot` paired directly with its visible label is one composite signal; do not add another marker elsewhere when an existing status or value column already communicates the same outcome.
- NEVER raw hex/oklch in components. Foreign brand colours (e.g. replicating Google's SERP chrome) are quarantined in a `tokens-*.ts` file, never inline.
- Semantic tokens already carry both themes. If you're writing a `dark:` variant for a colour, you picked the wrong token — for genuinely asymmetric needs use the paired `custom-*-dark-*` tokens.
- Agent identity uses `agent-1`…`agent-5` (+ `-bg`/`-border`); charts use `chart-1`…`chart-5`. Don't invent categorical palettes.

## Layout & spacing

- Stack with flex + `gap-*`. Margins between siblings are drift.
- Content rows are fluid (`w-full`); the panel owns the width. NEVER pin a row to a pixel width.
- **Divergence on record:** `ResizableHandle` takes `orientation='row'` in a vertical group instead of reading upstream's `aria-[orientation=horizontal]`. Those variant classes tie with a call site's `aria-disabled:h-0` and Tailwind emits them later, so a disabled handle could never collapse; plain classes from the prop keep call-site variants winning.
- **Divergence on record:** `edge-line` tab triggers use upstream's `px-1.5`, and pair with `TabsIndicator variant='line'` — a 2px bar that slides along the bottom edge. Don't put the `line` indicator under `line` triggers; they already draw their own `border-b-2`.
- Choose row orientation against the longest legitimate value, not the fixture. Compact scalar values use the inline `StatRow` pattern; URLs, code, prose, and other unbounded values put the label above the value so the content keeps the full panel width.
- For a bounded local list, ask whether a destination adds capability. If yes, summarize and offer `View all`; if no, keep the complete list in place and cap it with `ScrollFade` so the next section remains discoverable. Truncation is reserved for stable columns where the full value is still available through a link or tooltip.
- Icons are Lucide: `size-3.5` (14px) pairs with SERP Lens `text-sm` (13px), while `size-3` (12px) pairs with `text-xs` (12px). Shadcn primitives own icon sizing: place bare icons inside `Button`, `DropdownMenuItem`, `CommandItem`, `SelectItem`, `TabsTrigger`, and `InputGroup` primitives. In labelled `Button`s, mark icons with `data-icon='inline-start'` or `data-icon='inline-end'`; the primitive uses that direction and its size variant to size and space the icon. Use an explicit `size-*` only for an intentional exception such as standalone, status, illustrative, favicon, avatar, swatch, or placeholder geometry. Never size an icon with a text class.
- **`AssistantMark` is the one icon that means _our_ assistant** (`…/ai-panel/ui/assistant-mark.tsx`). It is the assistant orb at rest — the same dot cast, still, drawn in `currentColor` — so it takes the slot's size like any Lucide icon and needs no `size-*`. Use it on controls and surfaces that invoke our AI: the Ask AI affordances, AI suggestion rows, and buttons whose click hands work to the assistant. Three things it is not. It never stands for **someone else's AI** — third-party assistants and AI-search analysis (AI Overviews, citations, an AI-mode search engine) keep a plain Lucide icon, because branding another vendor's AI as ours is a lie the icon tells silently. It never means **new, magic, or premium**; that is what a Lucide sparkle is for. And it does not label the assistant's **configuration or its output status** — skills, connections and permissions take concrete function icons (an individual skill carries its own), while a finished step follows the status-marker grammar above.
- The mark holds still by default. Add `wake='hover'` only where clicking the control starts the AI, so a list of AI rows never twitches under the pointer, and pass `active` while the assistant is genuinely working. Inside the AI panel, live states stay with the full `AssistantOrb`; the mark is its icon-slot form, and the two share one cast so they are the same object rather than a likeness.

## Badges

- **Badge registry adaptation:** `Badge` exposes ReUI-inspired `xs`–`xl` sizes, standard/full radii, and `info` / `success` / `warning` / `destructive` treatments in solid, `-light`, and `-outline` forms. Existing product status pills use the quiet `*-light` variants; solid variants are reserved for high-emphasis status. The omitted radius stays full so established product badges do not change shape, and compact sizes stay on the product `text-xs` token instead of copying ReUI's raw sub-12px values.
- **Categorical badges ride the agent palette.** `Badge` also exposes `agent-1`…`agent-5` (the `-bg`/`-border` surface form). This is the one sanctioned categorical badge palette, so a feature with a fixed set of categories (the SERP panel's four search intents, for instance) maps each category onto a tone at its call site and keeps that map beside its labels and icons. The primitive stays domain-free — never add a variant named after a product concept — and no feature gets its own hue set.

## Decorative treatment

No painted decorative gradients or glassmorphism inside content panels. Functional
gradient masks for overflow and text reveals are allowed: they introduce no colour
or decorative surface. Brand-gradient exceptions stay in their existing token
files and owning components.

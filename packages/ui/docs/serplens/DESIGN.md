# SERP Lens Design

A dense, keyboard-driven workspace for SEOs and their agents: inspection panels beside a
live page and workspace views inside a translucent shell. Keep the interface
compact and data-led, with neutral chrome and colour reserved for meaning.

This guide describes product intent and when to use existing components. Component
source defines the available API and tokens define values. If implementation and
intent disagree, record the mismatch; do not silently rewrite the rule to bless a
bug or invent an unsupported variant. Product copy lives in [WRITING.md](WRITING.md).
Marketing has its own [design guide](apps/marketing/DESIGN.md). Keep each design
decision in its owning topic; code comments should explain implementation
constraints rather than duplicate this guide.

## Find the relevant pattern

| Work                                                              | Reference                                         |
| ----------------------------------------------------------------- | ------------------------------------------------- |
| Text, semantic colour, badges, icons and data layout              | [Foundations](docs/design/foundations.md)         |
| Surface roles, boundaries, shadows, radius and popup sizing       | [Surfaces and elevation](docs/design/surfaces.md) |
| Inspection sections, Frame composition and panel spacing          | [Frames](docs/design/frames.md)                   |
| Chevron direction, keyboard/focus, forms, async states and motion | [Interactions](docs/design/interactions.md)       |
| Choose the nearest existing component or surface                  | [Surface recipes](docs/design/recipes.md)         |

Consult the topic the change needs; do not load every reference for a small edit.
Paths inside topic prose are repository-relative unless presented as Markdown links.

## Sources of truth

| What                                                | Where                                                                                                |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Tokens — color, radius, type, shadow, motion        | `packages/ui/src/styles/theme.css` (Tailwind v4 `@theme`, OKLCH, light + `.dark` values in one file) |
| Primitives — Button, Badge, Text, EmptyState, …     | `packages/ui/src/components/` (shadcn-over-Base-UI + CVA), imported as `@serplens/ui/<name>`         |
| Motion presets (JS layer)                           | `packages/ui/src/lib/animation.ts` — mirrors the CSS motion tokens; the two must agree               |
| Panel composites — StatRow, rows/tiles, score rings | `apps/desktop-app/src/components/global/content-panel/`                                              |

Repository constraints live in [AGENTS.md](AGENTS.md); renderer conventions live in [renderer AGENTS.md](apps/desktop-app/src/AGENTS.md).

## Design priorities

- **Density supports scanning.** Compact rows and the existing type scale serve repeated professional use; spacing still separates unrelated groups.
- **Hierarchy has a purpose.** Surface tone groups content, boundaries separate it, and shadows convey elevation. Use the owning component's treatment; see [surfaces](docs/design/surfaces.md) for Frame's current behavior and open visual review.
- **Colour carries meaning.** Neutral chrome; status, brand moments and agent identity use their established semantic palettes.
- **Numbers align.** Standalone figures and codes use `Text mono`; URLs, dates, emails and phrases stay sans.
- **Interaction stays consistent.** In-place disclosures use right → down. Navigation and popup indicators keep their own semantics; [known component mismatches](docs/design/interactions.md#disclosures-and-chevrons) remain explicit.

## Registry alignment

Shared primitives track shadcn's `base-nova` structure, prop names, variant axes,
defaults, and exported parts, including parts without current consumers. Preserve
computed upstream values. Record intentional divergences here beside the affected
rule so they are not mistaken for bugs. Use `pnpm dlx shadcn@latest docs <component>`
when the relevant component API is unfamiliar or version-sensitive.

- **Breadcrumb.** `BreadcrumbList` adds `size`: `default` is upstream; `xs` keeps a trail
  on one line in a pane header, at 12px, with the current page truncating. `BreadcrumbLink`
  adds a pointer and the focus ring, since in-app trails render it as a `button`.
- **Button.** Adds the `inline` size beside `inline-xs`: an action inside running text, such as
  a link to another item in a property value, at the text's own size and weight, wrapping with it.
- **Sidebar.** `SidebarMenuSub`'s `border` variant takes its width from its left margin, as
  upstream's submenu does, rather than full width, which ran it past its row; the other
  variants stay full width.

## The reuse ladder

Work down; stop at the first rung that fits.

0. **Check house components first.** When a primitive is missing or needs an upstream comparison, inspect `pnpm dlx shadcn@latest view <component> --cwd packages/ui`. Treat shadcn/ReUI as a composition reference when an equivalent exists; install only when none does.
1. **A primitive exists** in `@serplens/ui` → use it. Never restyle it via `className` (no sizing, padding, colour, or radius overrides — layout positioning only).
2. **A primitive is close** → add a CVA variant to the primitive in `packages/ui`, then use it. Variants are cheap; call-site overrides are drift.
3. **A composite exists** in `content-panel/ui/` (rows, cards, chips, rings) → use it. Check before hand-rolling anything that looks like a row, card, chip, or status marker.
4. **Genuinely new composite** → build it from primitives + tokens, as compound components with the `children ?? default` slot shape (see `StatRow`).
5. **The token you need doesn't exist** → add it to `theme.css` first, then use it. Never inline the raw value. A missing token is a system gap, not permission for an arbitrary value.

**How to notice you're breaking rung 1.** A `className` that _cancels_ what a primitive already does is a variant request wearing a disguise — `border-0 bg-transparent p-0 shadow-none` on a field, `has-[>button]:mr-0` on an addon, `bg-muted/30` on an `InputGroup`, a size class on an icon the primitive already sizes. Overriding `h-*` is the sharpest tell of all: it almost always means the wrong `size` variant was picked, so read the variant's height before adding one. Fix these on the primitive (rung 2), not at the call site.

## Designing a net-new surface

When no archetype fits (a new view, a new interaction model):

1. **Name it first.** State who uses the surface, what they need to understand or do, and which evidence deserves priority. Then name the nearest existing surface and reuse its relevant structure; the user’s task determines the composition.
2. **Derive, don't invent.** Same surface roles, same radius roles, same section grammar, same type ladder, same motion tokens. Novelty budget goes into the layout and the data presentation, never into new colours, shadows, or type sizes.
3. **Commit to one direction.** Pick the density and structure and follow through — a hedged design that's half-dashboard, half-panel reads as neither.
4. **New primitives go to `packages/ui`.** If the surface genuinely needs a new atom, build it as a token-bound CVA primitive there — a one-off style in app code is how drift starts.

## Review the changed surface

Check the affected states and component contract, reusing existing evidence where
behavior is unchanged:

- Tokens and supported variants own appearance; no consumer overrides or invented APIs.
- Real long values, loading, empty and error states retain the intended layout.
- Hover, keyboard focus, selected and disabled states remain distinguishable.
- Text/status meaning survives without colour alone; icon-only actions have names.
- Both themes, reduced motion and reduced transparency preserve hierarchy and state.
- Shared Frame rows retain one divider and one owner of padding; no nested duplicate chrome.

Put a correction where it belongs: design judgment in its owning topic, reusable
mechanics in the primitive, and reproducible mechanical failures in focused checks.
Update related documentation only where the contract or guidance changes. Keep
known implementation differences separate from settled conventions.

[Primitive status](docs/design/primitive-status.md) distinguishes merged APIs from pending work.

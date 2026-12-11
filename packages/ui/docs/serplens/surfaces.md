# Surfaces and elevation

[Design index](../../DESIGN.md). Sources: [theme tokens](../../packages/ui/src/styles/theme.css),
[Frame](../../packages/ui/src/components/frame.tsx), and [Card](../../packages/ui/src/components/card.tsx).

## Give each treatment a job

Surface tone groups content. A border or hairline makes a boundary legible.
A shadow communicates separation or elevation. Combining a boundary and a shadow
is valid when they perform different jobs; do not add multiple treatments that
repeat the same boundary. Prefer the shared component's treatment over local CSS.

This replaces the blanket “borders over shadows” preference. `shadow-ring-*`
tokens already combine a hairline with an elevation shadow. Their name is not a
reason to classify them as borders only or strip their elevation.

Google's [Material 3 guidance](https://developer.android.com/develop/ui/compose/designsystems/material3#elevation)
distinguishes tonal elevation from shadow elevation. The useful principle here is
to assign surface roles deliberately; our neutral palette and desktop density
remain SERP Lens decisions.

## Current component treatment

| Component      | Current treatment                                                           | Usage consequence                                                                  |
| -------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `Frame`        | Muted grouping ground; `default` has a border; `shadow` defaults to `false` | Use the wrapper to group a section; do not assume it is floating                   |
| `FramePanel`   | Parent-owned surface and border, plus `shadow-xs`                           | Keep boundary and shallow elevation together until the shared treatment is revised |
| Default `Card` | `bg-card` with `shadow-ring-xs`                                             | Use the composite token rather than adding another outline                         |
| Inset `Card`   | `bg-card-muted` with a border                                               | Group inset content using the component's supported style                          |

The Frame/FramePanel visual treatment is under review. The rows above describe
what ships, not a verdict that its hierarchy is finished. Preserve the component
contract while comparing alternatives; change the shared primitive and this table
together after the intended treatment has been chosen and checked in the app.

## Surfaces, borders, radius

- Choose surface tokens by role: `background-vibrant` for the window shell, `panel` for workspace surfaces, `card-muted` for inset grouping, `card` for content panels, and `popover` for floating content. These are roles, not a requirement to nest every level. Frame's parent sets its panel surface through shared variables.
- The existing workspace chrome uses `bg-panel rounded-xl shadow-ring-hard-md`. Reuse the owning shell component; this is not a class recipe for every nested `FramePanel`.
- Card boundary is `border-border`; inner subdivisions and softer hairlines are `border-border-soft`.
- Dense inset cards use the shared `density='compact'` section variant on `CardHeader` and `CardFooter`; never recreate its header/footer spacing with call-site padding classes.
- Radius by role, against the `--radius-*` ladder in `theme.css`: surfaces and cards `rounded-xl` (10px); controls and floating surfaces `rounded-lg` (8px); items inside a floating surface, plus small chips and markers, `rounded-md` (6px). Pills are deliberate exceptions, not defaults.
- Registry style is **`base-nova`** — set in `components.json` for `packages/ui`, `apps/desktop-app` and `apps/marketing`. The radius roles above are Nova's. Two Nova idioms must be translated rather than copied: it derives radii from `--radius` (`rounded-[calc(var(--radius)-3px)]`) and caps them (`min(var(--radius-md),12px)`), but our `--radius` is Tailwind's 4px rather than shadcn's ~10px, so pick the explicit step instead. Keep the control's shipped edge/elevation treatment; do not strip its shadow merely to match Nova.
- **Floating-surface width comes from the trigger and the content, not from a picked number.** A listbox is `w-(--anchor-width)` with a `min-w-*` floor, so it lines up with the field that shows its value — `SelectContent` and `ComboboxContent` ship this. `DropdownMenuContent` is `w-max` against a `min-w-32` floor, capped at `--available-width`: its rows set the width, because a menu opened from an icon button would otherwise squeeze every label into 128px. A menu that should line up with a wide trigger sets `w-(--anchor-width)` itself, as the help menu does. A **submenu** is `w-auto` against a lower floor: its trigger is a menu row, so there is no width worth inheriting. A **popover** sets no width at all — it holds arbitrary content, so the caller owns it. Nova's own defaults, and the reason we keep them: a fixed default width matches no trigger, so every call site ends up correcting it and each picks a different number.
- **Divergence on record:** `ComboboxContent` anchors to the whole field, where upstream anchors to the input and pads its min-width — ours carry leading addons, so the input no longer starts at the field's edge.
- **Divergence on record:** `SelectContent width='content'` is `w-auto` against a `min-w-(--anchor-width)` floor, for a compact toolbar select whose trigger is narrower than its option labels. The default stays the anchor width; don't reach for `content` on a full-width field.
- **Divergence on record:** `ContextMenuContent` has no trigger width to inherit — a context menu opens at the pointer — so it is `w-auto` against a floor. Its submenu follows the submenu rule above, and it takes the same `solid` / `translucent` and `size` axes as `DropdownMenuContent`.
- **An explicit width on a menu is for rows of varying length.** A menu of user-supplied names, or one that should hold its size as rows change, sets a `w-*` step so a long name can't stretch it across the window. A menu of fixed labels needs no width. Never an arbitrary `w-[280px]`; use the spacing step.
- Window vibrancy (`background-vibrant`, backdrop blur) belongs to the outer `<main>` shell only — never inside content panels. Respect `.reduce-transparency`. (The `glass*` tokens are legacy — only dead chrome still uses them; don't reach for them.)

## Evaluate a Frame treatment

Compare the same real section with the current treatment, tonal grouping with
one content boundary, and tonal grouping with shallow content elevation. Include
stacked rows, separated panels and a collapsed section in both themes. The choice
should keep header/content hierarchy clear without making every row a floating
card. Keep focus, selected-state contrast and the single shared row dividers intact.

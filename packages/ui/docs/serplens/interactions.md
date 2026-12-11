# Interaction and content states

[Design index](../../DESIGN.md). Paths in retained recipes are repository-relative.

## Interaction states

- Focus: `focus-visible:ring-[3px] focus-visible:ring-ring/50` — the house focus ring (currently the one sanctioned arbitrary value).
- Press: `active:scale-97` with `transition-[color,box-shadow,transform] duration-(--duration-quick)` — see `Button`. `ButtonGroup` suppresses that scale on its direct buttons because transformed members break the welded border seam.
- Every interactive element has hover, focus-visible, and disabled treatments. Hover/active is a background shift, not a colour change.
- **Which hover fill depends on what's behind it.** On the translucent window chrome (global rail, browser topbar controls) use the alpha **overlay** tokens — `bg-muted-overlay`, `border-border-overlay` — so the vibrancy tints through instead of showing an opaque patch. On opaque content surfaces (panels, rows, menus) use the solid `accent` / `muted` fills. Overlay on glass, solid on opaque.
- A URL that is a destination renders through `Link variant='text'`, not plain text with a click handler. Its underline appears on hover and focus; content-panel destinations open in a new tab so inspection context stays in place. This is the deliberate exception to background-shift hover treatment.

## Disclosures and chevrons

The intended product convention for an in-place disclosure is **right when
collapsed, down when expanded**. Rotate the same right-pointing chevron by 90°;
keep its slot and the label's baseline stable. Use the existing motion preset or
duration token, and preserve state indication when reduced motion removes rotation.

| Meaning                                              | Indicator behavior                                                                   |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------ |
| Reveal or hide content in place                      | Right → down as the disclosure opens                                                 |
| Navigate to another view or drill into a destination | Directional navigation indicator; it does not rotate into an expanded state          |
| Open a select, combobox, menu or picker              | Use the owning primitive's popup indicator; do not apply the disclosure rule blindly |

Use a button or the Base UI disclosure trigger. Its `aria-expanded` value must
match visibility; retain the primitive's content relationship and keyboard behavior.
Enter and Space toggle a focused disclosure. The chevron is decorative when the
button already has a meaningful accessible name. Make the header's action area
usable, rather than requiring a click on the small glyph. Keep copy/menu buttons
as sibling controls so activating them does not also toggle the section.

These semantics follow the [WAI-ARIA disclosure pattern](https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/).
Arrow direction is our product convention: other systems differ—for example,
[Carbon uses down/up](https://carbondesignsystem.com/components/accordion/usage/#states).

Current matches include [property rows](../../apps/desktop-app/src/components/global/content-panel/ui/property-row.tsx),
[alert rows](../../apps/desktop-app/src/components/global/content-panel/ui/alert-row.tsx),
and [security header rows](../../apps/desktop-app/src/components/global/content-panel/content-panel-sections/security-header-row.tsx).
Current mismatches include the shared [AccordionTrigger](../../packages/ui/src/components/accordion.tsx)
(down/up), the default [CollapsibleTrigger](../../packages/ui/src/components/collapsible.tsx)
icon (`ChevronsUpDown`), [source-aware robots](../../apps/desktop-app/src/components/global/content-panel/content-panel-sections/indexability-sections/source-aware-robots-section.tsx)
(fix pending in [#2700](https://github.com/serplens/serplens/pull/2700)),
and [rich results cards](../../apps/desktop-app/src/components/global/content-panel/ui/rich-results-card.tsx).
These are implementation differences to resolve in a component change, not a
reason to add consumer CSS overrides to shared primitives.

## Keyboard and focus

A visible hover affordance must also be reachable with the keyboard. Preserve
`focus-visible` treatment independently of hover and selected state. Use the
shared primitive's focus management for dialogs, menus and popovers. Icon-only
controls need an accessible name; a tooltip is supplementary, not the only label.
When an action hides or removes the focused content, return focus to its trigger
or the next meaningful control rather than leaving it on a hidden element.

## Forms

- New forms use `FieldGroup` + `Field` from `@serplens/ui/field` for labels, descriptions, grouped controls, and errors. Wrap the actual input/textarea/select in `FieldControl` so helper and error text are wired through `aria-describedby`. Keep the older `@serplens/ui/form` RHF wrapper only for legacy surfaces until they are migrated.
- Always render a native `<form onSubmit={form.handleSubmit(onSubmit)}>` around the submit button. Dialog footers may sit inside that form; buttons that submit the form use `type='submit'`, while secondary controls inside the form use `type='button'`.
- Validation state goes on both layers: `data-invalid` on `Field`, `aria-invalid` on the input/textarea/select. Render zod/RHF messages with `FieldError`, passing the field error as an array when coming from `form.formState.errors`.
- Use `FieldDescription` for helper text and `FieldSet` + `FieldLegend` for related groups such as arrays, radios, and checkboxes.
- Numeric steppers use `@serplens/ui/number-field`. It preserves ReUI's Base UI composition and size axis, adapted to the product control tokens and Lucide icons; visible labels remain `FieldLabel`s associated with the generated input through the root `id`.
- Dates use `DatePicker`; timestamp fields use `DateTimePicker`, which composes that trigger with the shared `TimeInput`. The `time` Input variant owns the native time-control styling so consumers only provide layout.
- Field-like controls use `bg-field-control`: it resolves to the light control surface in light mode and shadcn's translucent `input/30` surface in dark mode. Popup chrome may apply its own muted field treatment, as `ComboboxContent` does for a search input inside the popup. Keep structural chrome on `bg-control`; do not override a field's surface at the call site. A field placed directly on the window's vibrancy, such as the AI page's chat search, uses `InputGroup variant='chrome'`, matching `Button`'s `chrome`: an overlay fill that deepens on focus, with no ring. `translucent` is reserved for see-through popups (`appearance='translucent'` on menus and Select).

## Async states

- **Initial or foreground load** → replace the affected content with a skeleton that matches the loaded surface's Frame topology, panel count, and row/tile rhythm. Stable chrome such as the section title remains real; skeletonizing text that cannot change creates needless movement.
- **Background refresh with usable data** → keep the current content visible and show a quiet working state. Stale content must never masquerade as a new foreground result, and a refresh must not fall through to the empty-state copy while the request is running.
- **Page change in a browser tab** → side-panel panels that read the page (`keepsPreviousPage` in the panel registry) keep showing the previous page until the next one is assessed, then swap once, never passing through an empty or partial state. A change slower than a second turns each section into a skeleton of its own layout, held for at least 400ms, and the next page's content replaces it only as the reveal starts: titles, labels, filter names, table headings and actions stay; values become text-shaped lines, images and status icons become blocks, meters become one solid line, and status colours go grey. Content that isn't the page's, such as an upgrade prompt, is marked `data-page-static` and stays as it is. While the previous page shows, actions bound to the tab's page (Ask AI, link and validation checks, copy, export) are disabled. `apps/desktop-app/src/styles/page-skeleton.css` selects by `data-slot`, so renaming a slot it lists means updating it there too.
- `FrameSkeleton` is the default for inspection sections. A spinner is for a compact action whose surrounding layout is already stable, not a substitute for an entire section.
- `Spinner` is a dot matrix with square cells and size-dependent density. Use its `size` prop; retain a legible static pattern when motion is reduced or `animated={false}`. This is an intentional registry divergence. [Implementation rationale](../../packages/ui/docs/spinner.md) belongs with the primitive.

## Motion

- CSS: easings via `ease-*` utilities, durations via `duration-(--duration-*)`. JS: presets from `@serplens/ui`'s `lib/animation.ts` (`springs`, `transitions`, `motionPresets`). NEVER inline ms values or cubic-beziers.
- Ambient loops that never resolve — the spinner's cell breath — sit outside the duration ladder above, which times transitions a user waits through. They get their own `--duration-spinner-*` tokens; they still never inline a raw ms value.
- Speed over delight: feedback uses the micro/quick end of the scale; `slow`/`very-slow` are for rare emphasis moments only. Honour `useReducedMotion`.
- The content-panel rail's names list reveals by clipping out from the rail's width, so the icons never move; names fade and unblur in, and appear without motion under reduced motion. Section tabs sit in the panel header as `edge-line` underline tabs.
- Panel-body `PanelTab` controls keep the icon in a stable slot while labels reveal through a horizontal mask. They show every label when space permits, then animate inactive labels to icon-only below the compact threshold while keeping the active label visible. Keep the label's line box stable; never animate its height.
- The Motion engineering rules (AnimatePresence mounting, no `transition-*` classes on motion elements, no manual `will-change`) are in [renderer conventions](../../apps/desktop-app/src/AGENTS.md#motion).

For animated empty-state previews, use `EmptyState.AnimatedPreview` with
page-specific render-prop items.

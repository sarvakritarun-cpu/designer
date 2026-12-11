# Frames and inspection sections

[Design index](../../DESIGN.md). [Frame source](../../packages/ui/src/components/frame.tsx)
defines the API; [surfaces](surfaces.md) records its current visual treatment.

Inspection sections use `Frame` (`@serplens/ui/frame`), three layers deep:

1. **Panel ground** — the side-panel scroll region (`gap-5` between sections).
2. **Section wrapper** — a `Frame`: muted ground, with `FrameHeader` carrying the **label at the top of the wrapper, outside the content**, and a right-aligned partner on the same row (`layout='row'` — count, control, score ring, or a `FrameTitleLink` drill-in).
3. **Content** — choose the shape from the table below. Row lists use one `FramePanel` per row with `stacked`, so shared panel borders form single dividers. Panel content is **chromeless**: the panel owns border, radius, background and inset, so a row never draws its own card or padding. A full-width field-like control that already owns its border, surface, inset and focus treatment may fill this layer directly; wrapping that control in a paddingless panel would duplicate its chrome.

`FrameHeader` is scan chrome, not another data shelf. It carries the title plus one compact partner or tight cluster; when status badges wrap or compete with the title, move each badge into the `FramePanel` row it describes. Section-wide actions after the content belong in `FrameFooter`; actions tied to one panel stay with that panel.

The cold-start failure mode is a flat white card with the heading inside it — that's the tell of a non-SERP-Lens mock. Settings use the same wrapper/header grammar at roomier spacing, with uniform rows and tables grouped inside one flush `FramePanel`.

## Choosing the Frame shape

| Content                                                | Shape                                                                                                       |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| A list of rows                                         | `<Frame spacing='xs' stacked>` + one `FramePanel` per row                                                   |
| Heterogeneous subsections                              | non-stacked `Frame` — they sit apart rather than merging                                                    |
| A 2-D run of tiles                                     | `FrameGrid` of panels                                                                                       |
| Separated panels that reveal as one group              | Animate one `FramePanelGroup`, not the padded panels inside it                                              |
| A table, chart, code block, scroll or virtualised list | ONE `<FramePanel flush>` — whole-panel content pads its own rows                                            |
| A full-width field-like control                        | Direct control — it already owns the content surface and focus treatment                                    |
| A row that is a hit target                             | `interactive` on the `FramePanel` for visual states; provide link/button semantics and keyboard behavior    |
| A collapsible section                                  | `CollapsibleGroup` **outside** the `Frame`, so `stacked` merging still applies                              |
| Content should weld to the wrapper edge                | `dense` Frame — use for previews and compact self-contained results, not as a general way to reduce padding |
| An action applies to the whole section                 | `FrameFooter`; panel-specific actions stay inside their owning panel                                        |
| Copyable analysis data                                 | `FrameCopyButton`; reveal from the smallest owning frame or panel                                           |

Three traps worth knowing. A wrapper element between `Frame` and its panels breaks `stacked` border merging — the rules are sibling selectors, and `display: contents` restores layout but not siblinghood. A padded panel around content that already pads its own rows double-insets the edges, which then read wider than the divider-split gaps between rows; that is what `flush` is for. And only `FramePanel` and `FrameHeader` carry the panel inset (`--frame-panel-*-px`); a bare child sits at the frame's own `--frame-px`, which is much smaller — so two children line up only if they are the same _kind_ of child. A label or field dropped in beside a `FramePanel` hangs left of the section title, and the fix is to match the sibling's structure, not to nudge padding.

## Supported controls

`Frame` variants are `default` (the default), `inverse`, and `ghost`. Spacing is
`xs`, `sm`, `default`, or `lg`; `stacked`, `dense`, and `shadow` default to false.
`FramePanel` supports `fit`, `flush`, and `interactive`. These are existing API
choices, not permission to select an unfamiliar visual variant by trial and error.
Start from the nearest recipe; ordinary row sections explicitly use `spacing='xs'`.

`interactive` supplies visual states on a `div`; it does not make the panel a
button or link. Preserve the real action's semantics, focusability and keyboard
activation. Keep secondary buttons outside another control's interactive area.

For disclosure direction and keyboard behavior, see [disclosures](interactions.md#disclosures-and-chevrons).

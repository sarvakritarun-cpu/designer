# Primitive integration status

[Design index](../../DESIGN.md). Snapshot checked on 14 September 2026 against
beta `f7a6aa744` and the PR diffs. This is a dated integration note, not an API
reference. Use the checked-out source for supported props; refresh this note when
the listed work lands. Do not implement a competing fix for a pending PR.

## Merged into beta

[Text #2482](https://github.com/serplens/serplens/pull/2482) merged on 12 September.
It adds `mono` and `truncate`, inherited colour, and semantic tones; supported sizes
and weights are narrower. [Foundations](foundations.md#typography) reflects that
contract. Our earlier checkout `099a8ecbf` predates it; the instruction cleanup was
rebased onto the beta snapshot above before this comparison.

## Still open

These form a stack: each row after #2491 targets the previous row's branch.
Pending props below are integration notes; they are not available recipes yet.

| PR                                                      | Pending change                                                                        | Guidance to revisit after merge                      |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| [#2491](https://github.com/serplens/serplens/pull/2491) | `Stack` with `surface='panel'` or `surface='page'`                                    | Section spacing; no arbitrary gap axis               |
| [#2500](https://github.com/serplens/serplens/pull/2500) | `FrameRow` and shared `StatRow`                                                       | Rows inside a flush panel inherit inset and dividers |
| [#2501](https://github.com/serplens/serplens/pull/2501) | AI panel adopts Frame composition                                                     | AI recipes and protected Frame data slots            |
| [#2502](https://github.com/serplens/serplens/pull/2502) | SkeletonBlock size axis, Skeleton default becomes `text`                              | Loading topology and text-height matching            |
| [#2503](https://github.com/serplens/serplens/pull/2503) | Removes Button `primary` alias; small icon radius changes                             | Button variants and marker radius                    |
| [#2505](https://github.com/serplens/serplens/pull/2505) | Frame for content/dashboard, flat Card for settings; removes inset styles and density | Settings guidance, Card table and recipes            |
| [#2658](https://github.com/serplens/serplens/pull/2658) | Automatic in-frame underline tab indicator                                            | Reconcile with beta's existing indicator API         |
| [#2662](https://github.com/serplens/serplens/pull/2662) | `FieldRow` for labels above values                                                    | Long-value recipes, label/value mono ownership       |

[#2700](https://github.com/serplens/serplens/pull/2700) separately targets beta and
includes the right→down source-aware robots disclosure fix. Keep it marked as
pending in the chevron mismatch list until it lands.

## Site Audit V2 base (APP-894)

Added on the V2 base, not on beta yet (M7-T01, 31 October 2026):

- `DataGridTableVirtual` has a windowed server mode: pass `blockSource` (a
  `DataGridBlockSource` from `data-grid/data-grid-block-store`) instead of
  `onFetchMore`. It renders a `<table role="grid">` with ARIA row and column counts,
  one tab stop and fixed-height skeleton rows. The append mode is unchanged.
- `reui/filters/filters-query-ast` builds `Filters` fields from field descriptions
  and emits the reader's `{ v: 1, dataset, root }` query without incomplete rules.

## Integration collisions to check

- Beta uses `TabsIndicator variant='line'` with `edge-line` triggers. #2658 instead
  introduces an automatic `edge-line` indicator from older source; settle that API
  during integration, then update the tabs guidance once.
- Beta settings currently use Frame with flush row/table content. #2505 proposes
  flat Card for settings and removes `style='inset'` / section `density`; current
  documentation should not preempt that change.
- `Stack`, shared `StatRow`, `FrameRow` and `FieldRow` are absent from this beta
  snapshot. The comparison uses existing primitives; rerun it against a new shared
  source snapshot when these APIs land. Record the component change separately
  from any guide change so an improvement is attributed to the right cause.

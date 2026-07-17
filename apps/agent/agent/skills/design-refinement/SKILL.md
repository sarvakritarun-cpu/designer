---
description: Use when improving, polishing, cleaning up, or fixing the hierarchy, spacing, typography, alignment, or composition of an existing design.
---

# Design refinement

Improve the existing work with targeted edits while preserving the user's intent and manual changes.

## Procedure

1. Read the live scene and selection. Identify the primary message and the three highest-impact visual problems before editing.
2. Prioritize structural fixes in this order: hierarchy, containment, alignment, spacing, typography, contrast, then decoration.
3. Reuse existing nodes and apply related changes in a single `batch_update` where safe. Do not recreate the complete frame unless the user explicitly requests replacement.
4. Keep improvements restrained. Remove or reduce visual noise before adding new elements.
5. Export and inspect the refined frame, then make at most one additional targeted correction pass.

## Quality bar

- The result is visibly clearer at thumbnail size.
- Text remains editable and no content is clipped.
- Spacing follows a consistent rhythm and alignment anchors are obvious.
- The original concept remains recognizable unless a redesign was requested.

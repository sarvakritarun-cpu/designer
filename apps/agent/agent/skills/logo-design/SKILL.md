---
description: Use when creating or refining a logo, wordmark, monogram, emblem, symbol, or compact visual identity.
---

# Logo design

Create a distinctive, reproducible identity concept rather than a decorated social post.

## Procedure

1. Extract the brand name, category, audience, personality, and practical use cases. If a missing fact would materially change the mark, ask one concise question; otherwise make a stated design assumption.
2. Choose one concept with a clear visual idea. Favor a memorable silhouette, deliberate negative space, and a form that remains recognizable at small size.
3. For every new logo containing a symbol, emblem, mascot, monogram, seal, or illustration, you MUST call `generate_vector_artwork` exactly once and then place its returned asset with `import_svg_from_asset`. A simple symbol is not an exception. Skip generation only when the user explicitly requests a typography-only wordmark or asks to preserve an existing logo symbol.
4. Keep the brand name, tagline, and all exact letterforms as native editable text. Never ask the vector model to render words.
5. Create the presentation frame and a named neutral artwork placeholder before vector generation. After a successful import, remove only that placeholder. If generation or import fails, retain the valid editable layout, state the limitation accurately, and do not claim that a custom vector was created.
6. Compose the primary mark, brand name, and only the minimum supporting typography needed to explain the concept. Avoid mockups, generic seals, arbitrary swooshes, and excessive effects.
7. Check the mark at approximately 64-pixel visual size, in monochrome, and against the background before finishing.

## Quality bar

- One core idea, not several unrelated symbols combined.
- At most two brand colors plus a neutral in the primary mark.
- Legible brand name and intentional spacing between symbol and wordmark.
- Editable vector/native shapes wherever possible.
- Do not describe a generated concept as trademark-safe or unique without a real clearance process.

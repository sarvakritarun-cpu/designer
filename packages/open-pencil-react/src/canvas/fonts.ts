import { DEFAULT_FONT_FAMILY } from "@open-pencil/core/constants"
import type { Editor } from "@open-pencil/core/editor"
import { fontManager } from "@open-pencil/core/text"

export type MissingDocumentFont = {
  family: string
  style: string
}

function uniqueFontKeys(fonts: Array<[string, string]>) {
  return [
    ...new Map(
      fonts.map(
        ([family, style]) =>
          [`${family}\u0000${style}`, { family, style }] as const
      )
    ).values(),
  ]
}

export async function hydrateDocumentFonts(
  editor: Editor
): Promise<MissingDocumentFont[]> {
  const pageIds = editor.graph.getPages().map((page) => page.id)
  if (pageIds.length === 0) return []

  const missing = uniqueFontKeys(await editor.loadFontsForNodes(pageIds))
  if (missing.length === 0) return []

  const fallbackDataByStyle = new Map<string, ArrayBuffer | null>()
  for (const { family, style } of missing) {
    let fallbackData = fallbackDataByStyle.get(style)
    if (fallbackData === undefined) {
      fallbackData =
        (await fontManager.loadFont(DEFAULT_FONT_FAMILY, style)) ??
        (await fontManager.loadFont(DEFAULT_FONT_FAMILY, "Regular"))
      fallbackDataByStyle.set(style, fallbackData)
    }
    if (fallbackData) {
      fontManager.markLoaded(family, style, fallbackData)
    }
  }

  // The first pass computes layout before fallbacks are registered. A second
  // pass recomputes text metrics and registers every fallback with CanvasKit.
  await editor.loadFontsForNodes(pageIds)
  return missing
}

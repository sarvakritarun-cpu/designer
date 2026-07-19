import { readFileSync } from "node:fs"

import { describe, expect, it } from "vitest"

describe("Designer media rollout", () => {
  it("gates Pexels tools by credentials instead of feature flags", () => {
    for (const path of [
      "../agent/tools/search_images.ts",
      "../agent/tools/import_pexels_image.ts",
    ]) {
      const source = readFileSync(new URL(path, import.meta.url), "utf8")

      expect(source).toContain("defineDynamic")
      expect(source).toContain('isServerSecretConfigured("PEXELS_API_KEY")')
      expect(source).not.toContain("disableTool")
    }
  })
})

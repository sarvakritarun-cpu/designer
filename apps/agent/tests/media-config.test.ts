import { readFileSync } from "node:fs"

import { describe, expect, it } from "vitest"

import { areDesignerMediaToolsEnabled } from "../agent/lib/config"

describe("Designer media rollout", () => {
  it("requires an explicit enabled flag", () => {
    expect(areDesignerMediaToolsEnabled({})).toBe(false)
    expect(
      areDesignerMediaToolsEnabled({ DESIGNER_MEDIA_TOOLS_ENABLED: "false" })
    ).toBe(false)
    expect(
      areDesignerMediaToolsEnabled({ DESIGNER_MEDIA_TOOLS_ENABLED: " true " })
    ).toBe(true)
  })

  it("gates custom tools dynamically instead of disabling framework tools", () => {
    for (const path of [
      "../agent/tools/search_images.ts",
      "../agent/tools/import_pexels_image.ts",
    ]) {
      const source = readFileSync(new URL(path, import.meta.url), "utf8")

      expect(source).toContain("defineDynamic")
      expect(source).not.toContain("disableTool")
    }
  })
})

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
})

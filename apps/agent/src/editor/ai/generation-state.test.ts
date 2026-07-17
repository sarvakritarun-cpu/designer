import { describe, expect, it } from "vitest"

import {
  getGenerationStageForTool,
  shouldShowGenerationGhost,
} from "./generation-state"

describe("AI generation presentation", () => {
  it("shows a ghost only for likely design work on an empty canvas", () => {
    expect(
      shouldShowGenerationGhost({
        attachmentCount: 0,
        canvasNodeCount: 0,
        prompt: "Create a Diwali post",
      })
    ).toBe(true)
    expect(
      shouldShowGenerationGhost({
        attachmentCount: 0,
        canvasNodeCount: 0,
        prompt: "hello",
      })
    ).toBe(false)
    expect(
      shouldShowGenerationGhost({
        attachmentCount: 1,
        canvasNodeCount: 0,
        prompt: "Use this",
      })
    ).toBe(true)
    expect(
      shouldShowGenerationGhost({
        attachmentCount: 0,
        canvasNodeCount: 2,
        prompt: "Improve this design",
      })
    ).toBe(false)
  })

  it("maps namespaced tool calls to stable canvas stages", () => {
    expect(getGenerationStageForTool("web_search")).toBe("researching")
    expect(getGenerationStageForTool("designer__render_design")).toBe(
      "building"
    )
    expect(
      getGenerationStageForTool("designer__set_image_fill_from_asset")
    ).toBe("imagery")
    expect(getGenerationStageForTool("generate_vector_artwork")).toBe("imagery")
    expect(getGenerationStageForTool("designer__import_svg_from_asset")).toBe(
      "building"
    )
    expect(getGenerationStageForTool("designer__set_text_properties")).toBe(
      "styling"
    )
    expect(getGenerationStageForTool("designer__validate_design")).toBe(
      "reviewing"
    )
  })
})

import { existsSync, readFileSync, readdirSync } from "node:fs"
import { GraphicDesignSkillIdSchema } from "@workspace/agent-contracts"
import { describe, expect, it } from "vitest"

const SKILLS_DIRECTORY = new URL("../agent/skills/", import.meta.url)

describe("Designer agent skills", () => {
  it("packages one Eve skill for every shared skill ID", () => {
    const packagedSkills = readdirSync(SKILLS_DIRECTORY, {
      withFileTypes: true,
    })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort()

    expect(packagedSkills).toEqual(
      [...GraphicDesignSkillIdSchema.options].sort()
    )
    for (const skillId of packagedSkills) {
      expect(existsSync(new URL(`${skillId}/SKILL.md`, SKILLS_DIRECTORY))).toBe(
        true
      )
    }
  })

  it("makes custom vector generation mandatory for new symbolic logos", () => {
    const logoSkill = readFileSync(
      new URL("logo-design/SKILL.md", SKILLS_DIRECTORY),
      "utf8"
    )

    expect(logoSkill).toContain(
      "you MUST call `generate_vector_artwork` exactly once"
    )
    expect(logoSkill).toContain("typography-only wordmark")
    expect(logoSkill).toContain("`import_svg_from_asset`")
  })
})

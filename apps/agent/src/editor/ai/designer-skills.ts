import type {
  GraphicDesignSkillId,
  DesignerTurnContext,
} from "@workspace/agent-contracts"

export type DesignerSkillDefinition = {
  description: string
  id: GraphicDesignSkillId
  prompt: string
  title: string
}

export const DESIGNER_SKILLS: readonly DesignerSkillDefinition[] = [
  {
    description: "High-contrast video thumbnails built to win the click",
    id: "youtube-thumbnail",
    prompt: "Create a scroll-stopping YouTube thumbnail",
    title: "YouTube thumbnail",
  },
  {
    description: "Polished square and vertical graphics for social feeds",
    id: "social-post",
    prompt: "Create an Instagram post for a product launch",
    title: "Social post",
  },
  {
    description: "Conversion-focused ads with one unmistakable message",
    id: "marketing-creative",
    prompt: "Design a bold landscape ad for my campaign",
    title: "Ad creative",
  },
  {
    description: "Apply an existing palette, typography, and visual language",
    id: "brand-application",
    prompt: "Apply my brand style to the current design",
    title: "Apply brand",
  },
  {
    description: "Distinctive marks, wordmarks, and editable brand concepts",
    id: "logo-design",
    prompt: "Create a distinctive logo for my brand",
    title: "Logo design",
  },
  {
    description: "Improve hierarchy, spacing, typography, and composition",
    id: "design-refinement",
    prompt: "Improve the visual hierarchy of the current design",
    title: "Refine design",
  },
] as const

const DESIGNER_SKILLS_BY_ID = new Map(
  DESIGNER_SKILLS.map((skill) => [skill.id, skill])
)

const DESIGNER_SKILLS_BY_PROMPT = new Map(
  DESIGNER_SKILLS.map((skill) => [skill.prompt, skill])
)

export const DESIGNER_SKILL_SUGGESTIONS = DESIGNER_SKILLS.slice(0, 4).map(
  ({ description, prompt, title }) => ({
    label: description,
    prompt,
    title,
  })
)

export function getDesignerSkill(id: GraphicDesignSkillId) {
  return DESIGNER_SKILLS_BY_ID.get(id)
}

export function getDesignerSkillForPrompt(prompt: string) {
  return DESIGNER_SKILLS_BY_PROMPT.get(prompt)
}

export function createDesignerTurnContext({
  canvasSnapshot,
  designerAssets,
  formatResolution,
  formatSelection,
  graphicDesignSkill,
  kind,
  modelSelection,
  version,
}: DesignerTurnContext): DesignerTurnContext | undefined {
  const context: DesignerTurnContext = {
    kind,
    version,
    ...(canvasSnapshot ? { canvasSnapshot } : {}),
    ...(designerAssets?.length ? { designerAssets } : {}),
    ...(formatResolution ? { formatResolution } : {}),
    ...(formatSelection ? { formatSelection } : {}),
    ...(graphicDesignSkill ? { graphicDesignSkill } : {}),
    modelSelection,
  }

  return context
}

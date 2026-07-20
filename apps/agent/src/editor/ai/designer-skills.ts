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
    description: "Distinctive marks, wordmarks, and editable brand concepts",
    id: "logo-design",
    prompt: "Create a distinctive logo for my brand",
    title: "Logo design",
  },
  {
    description: "Polished square posts with strong visual hierarchy",
    id: "social-post",
    prompt: "Create an Instagram post for a product launch",
    title: "Social post",
  },
  {
    description: "Campaign visuals that make one message impossible to miss",
    id: "marketing-creative",
    prompt: "Design a bold marketing creative for my campaign",
    title: "Marketing creative",
  },
  {
    description: "Apply an existing palette, typography, and visual language",
    id: "brand-application",
    prompt: "Apply my brand style to the current design",
    title: "Apply brand",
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
    ...(graphicDesignSkill ? { graphicDesignSkill } : {}),
    modelSelection,
  }

  return context
}

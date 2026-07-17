import {
  createContext,
  useContext,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from "react"
import type { GraphicDesignSkillId } from "@workspace/agent-contracts"

type DesignerSkillContextValue = {
  selectedSkillId: GraphicDesignSkillId | null
  setSelectedSkillId: Dispatch<SetStateAction<GraphicDesignSkillId | null>>
}

const DesignerSkillContext = createContext<DesignerSkillContextValue | null>(
  null
)

export function DesignerSkillProvider({
  children,
  selectedSkillId,
  setSelectedSkillId,
}: DesignerSkillContextValue & { children: ReactNode }) {
  return (
    <DesignerSkillContext.Provider
      value={{ selectedSkillId, setSelectedSkillId }}
    >
      {children}
    </DesignerSkillContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useDesignerSkill() {
  const context = useContext(DesignerSkillContext)
  if (!context) {
    throw new Error(
      "useDesignerSkill must be used inside DesignerSkillProvider"
    )
  }
  return context
}

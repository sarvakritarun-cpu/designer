import { z } from "zod"

export const ToolNameSchema = z.string().min(1)

export type ToolName = z.infer<typeof ToolNameSchema>

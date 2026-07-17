export const EVE_AGENT_HOST = "/api/agent"

export const DESIGNER_MEDIA_ATTACHMENTS_ENABLED =
  process.env.NEXT_PUBLIC_AI_MEDIA_ATTACHMENTS_ENABLED === "true"

export function canSendToDesignerAgent(status: string | undefined) {
  return status === "connected"
}

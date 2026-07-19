export const EVE_AGENT_HOST = "/api/agent"

export function canSendToDesignerAgent(status: string | undefined) {
  return status === "connected"
}

import { DEFAULT_HEARTBEAT_INTERVAL_MS } from "../config/constants"

export type HeartbeatConfig = {
  intervalMs: number
}

export const DefaultHeartbeatConfig = {
  intervalMs: DEFAULT_HEARTBEAT_INTERVAL_MS,
} satisfies HeartbeatConfig

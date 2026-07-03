import type { BridgeRequest, BridgeResponse } from "./protocol"

export type BrowserRpcSender = (
  request: BridgeRequest
) => Promise<BridgeResponse>

export const BridgeErrorCode = {
  Busy: "BRIDGE_BUSY",
  BridgeDisconnected: "BRIDGE_DISCONNECTED",
  InvalidRequest: "INVALID_REQUEST",
  MethodNotFound: "METHOD_NOT_FOUND",
  PermissionDenied: "PERMISSION_DENIED",
  Timeout: "TIMEOUT",
} as const

export type BridgeErrorCode =
  (typeof BridgeErrorCode)[keyof typeof BridgeErrorCode]

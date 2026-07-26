import type {
  ActiveEditorResolution,
  BridgeRouterSummary,
} from "@workspace/agent-contracts"

import type { BridgeRequest, BridgeResponse } from "./protocol"

export type BridgeSessionState = "connected" | "disconnected"

export type BridgeSessionSummary = {
  connectedAt: number | null
  lastSeenAt: number | null
  sessionId: string | null
  state: BridgeSessionState
}

export const EmptyBridgeSessionSummary = {
  connectedAt: null,
  lastSeenAt: null,
  sessionId: null,
  state: "disconnected",
} satisfies BridgeSessionSummary

export interface BridgeSessionCoordinator {
  getSummary(): BridgeSessionSummary
  sendToActive(request: BridgeRequest): Promise<BridgeResponse> | null
}

export interface ActiveEditorRouter {
  clearSelection(): Promise<ActiveEditorResolution>
  getRouterSummary(): BridgeRouterSummary
  refreshRouter(): Promise<BridgeRouterSummary>
  resolveActive(): Promise<ActiveEditorResolution>
  select(documentId: string): Promise<ActiveEditorResolution>
}

export type BridgeSessionClose = (code: number, reason: string) => void

export type BridgeSessionSender = (
  request: BridgeRequest
) => Promise<BridgeResponse>

type ActiveBridgeSession = {
  close: BridgeSessionClose
  connectedAt: number
  lastSeenAt: number
  send?: BridgeSessionSender
  sessionId: string
}

export class BridgeSessionManager {
  private active: ActiveBridgeSession | null = null

  activate(
    sessionId: string,
    close: BridgeSessionClose,
    sender?: BridgeSessionSender,
    now = Date.now()
  ) {
    const previous = this.active
    if (previous && previous.sessionId !== sessionId) {
      previous.close(4000, "SESSION_REPLACED")
    }

    this.active = {
      close,
      connectedAt: now,
      lastSeenAt: now,
      send: sender,
      sessionId,
    }
  }

  clear(sessionId: string, close?: BridgeSessionClose) {
    if (
      this.active?.sessionId === sessionId &&
      (!close || this.active.close === close)
    ) {
      this.active = null
    }
  }

  expireStale(maxAgeMs: number, now = Date.now()) {
    const active = this.active
    if (!active || now - active.lastSeenAt <= maxAgeMs) {
      return false
    }

    active.close(4001, "HEARTBEAT_TIMEOUT")
    this.active = null
    return true
  }

  getActiveSessionId() {
    return this.active?.sessionId ?? null
  }

  sendToActive(request: BridgeRequest) {
    return this.active?.send?.(request) ?? null
  }

  getSummary(): BridgeSessionSummary {
    if (!this.active) {
      return EmptyBridgeSessionSummary
    }

    return {
      connectedAt: this.active.connectedAt,
      lastSeenAt: this.active.lastSeenAt,
      sessionId: this.active.sessionId,
      state: "connected",
    }
  }

  touch(sessionId: string, now = Date.now()) {
    if (this.active?.sessionId !== sessionId) {
      return false
    }

    this.active.lastSeenAt = now
    return true
  }
}

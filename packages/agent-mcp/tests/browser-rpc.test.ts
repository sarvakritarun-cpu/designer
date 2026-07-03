import { WebSocket } from "ws"
import { afterEach, describe, expect, it } from "vitest"

import {
  createBrowserBridgeServer,
  type BrowserBridgeServer,
} from "../src/bridge/browser-rpc"
import { BridgeErrorCode } from "../src/bridge/errors"
import { BridgeSessionManager } from "../src/bridge/sessions"
import type { AgentMcpConfig } from "../src/config/env"

const servers: BrowserBridgeServer[] = []

function config(overrides: Partial<AgentMcpConfig> = {}): AgentMcpConfig {
  return {
    bridgeHost: "127.0.0.1",
    bridgePort: 0,
    heartbeatIntervalMs: 50,
    requestTimeoutMs: 500,
    ...overrides,
  }
}

async function startBridge(
  overrides: Partial<AgentMcpConfig> = {}
): Promise<BrowserBridgeServer> {
  const sessions = new BridgeSessionManager()
  const bridge = createBrowserBridgeServer({
    config: config(overrides),
    sessions,
  })
  await bridge.start()
  servers.push(bridge)
  return bridge
}

function openClient(port: number) {
  return new Promise<WebSocket>((resolve, reject) => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}`)
    socket.once("open", () => resolve(socket))
    socket.once("error", reject)
  })
}

function waitForMessage(socket: WebSocket) {
  return new Promise<unknown>((resolve) => {
    socket.once("message", (data) => {
      resolve(JSON.parse(data.toString()))
    })
  })
}

async function send(socket: WebSocket, payload: unknown) {
  const response = waitForMessage(socket)
  socket.send(JSON.stringify(payload))
  return response
}

async function authenticate(socket: WebSocket, sessionId: string) {
  return send(socket, {
    id: `auth_${sessionId}`,
    method: "bridge.authenticate",
    params: {
      clientName: "test",
      protocolVersion: "0.1.0",
      sessionId,
    },
  })
}

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => server.stop()))
})

describe("browser bridge RPC", () => {
  it("authenticates a browser session and accepts heartbeat", async () => {
    const bridge = await startBridge()
    const socket = await openClient(bridge.port)

    await expect(authenticate(socket, "session_1")).resolves.toMatchObject({
      id: "auth_session_1",
      ok: true,
      result: { heartbeatIntervalMs: 50, sessionId: "session_1" },
    })

    expect(bridge.sessions.getSummary()).toMatchObject({
      sessionId: "session_1",
      state: "connected",
    })

    await expect(
      send(socket, {
        id: "heartbeat_1",
        method: "bridge.heartbeat",
        params: { sessionId: "session_1" },
      })
    ).resolves.toEqual({
      id: "heartbeat_1",
      ok: true,
      result: { ok: true },
    })
  })

  it("authenticates without a bridge token", async () => {
    const bridge = await startBridge()
    const socket = await openClient(bridge.port)

    await expect(authenticate(socket, "session_1")).resolves.toMatchObject({
      id: "auth_session_1",
      ok: true,
      result: { heartbeatIntervalMs: 50, sessionId: "session_1" },
    })

    expect(bridge.sessions.getSummary().state).toBe("connected")
  })

  it("rejects unsupported bridge methods", async () => {
    const bridge = await startBridge()
    const socket = await openClient(bridge.port)

    await authenticate(socket, "session_1")

    await expect(
      send(socket, {
        id: "unknown_1",
        method: "bridge.nope",
        params: {},
      })
    ).resolves.toMatchObject({
      error: { code: BridgeErrorCode.MethodNotFound },
      id: "unknown_1",
      ok: false,
    })
  })

  it("replaces the active v1 session with the newest authenticated client", async () => {
    const bridge = await startBridge()
    const first = await openClient(bridge.port)
    const second = await openClient(bridge.port)

    await authenticate(first, "session_1")
    await authenticate(second, "session_2")

    expect(bridge.sessions.getSummary()).toMatchObject({
      sessionId: "session_2",
      state: "connected",
    })
  })
})

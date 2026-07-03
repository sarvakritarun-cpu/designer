import { beforeEach, describe, expect, it } from "vitest"

import { BridgeErrorCode } from "../src/bridge/errors"
import {
  createBrowserBridgeServer,
  type BrowserBridgeServer,
} from "../src/bridge/browser-rpc"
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

async function postJson<T>(
  url: string,
  method = "POST",
  body: unknown = null
): Promise<T> {
  const response = await fetch(url, {
    body: body ? JSON.stringify(body) : undefined,
    headers: {
      "content-type": "application/json",
    },
    method,
  })

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`)
  }

  return response.json() as Promise<T>
}

function createAuthRequest(sessionId: string) {
  return {
    id: `auth_${sessionId}`,
    method: "bridge.authenticate",
    params: {
      clientName: "test",
      protocolVersion: "0.1.0",
      sessionId,
    },
  }
}

async function readStreamRequest(
  response: Response
): Promise<{ lines: string[]; event: string; data: string } | null> {
  if (!response.body) {
    return null
  }

  const decoder = new TextDecoder()
  const reader = response.body.getReader()
  let buffer = ""

  while (true) {
    const chunk = await reader.read()
    if (chunk.done) {
      return null
    }

    buffer += decoder.decode(chunk.value, { stream: true })

    const events = buffer.split("\n\n")
    if (events.length >= 2) {
      const complete = events.slice(0, -1).join("\n\n")
      buffer = events.at(-1) ?? ""

      const blocks = complete.split("\n\n")
      for (const block of blocks) {
        const lines = block.split("\n")
        const eventLine = lines.find((line) => line.startsWith("event:"))
        const dataLine = lines.find((line) => line.startsWith("data:"))
        if (!eventLine || !dataLine) {
          continue
        }

        const event = eventLine.replace("event:", "").trim()
        const data = dataLine.replace("data:", "").trim()
        return { data, event, lines: lines }
      }
    }
  }
}

beforeEach(() => {
  servers.splice(0).forEach((bridge) => void bridge.stop())
})

describe("browser bridge HTTP transport", () => {
  it("authenticates and accepts heartbeat", async () => {
    const bridge = await startBridge()
    const auth = await postJson<{
      id: string
      ok: boolean
      result: { sessionId: string }
    }>(
      `http://127.0.0.1:${bridge.port}/agent-bridge/auth`,
      "POST",
      createAuthRequest("session_1")
    )

    expect(auth.ok).toBe(true)
    expect(auth.result.sessionId).toBe("session_1")
    expect(bridge.sessions.getSummary()).toMatchObject({
      sessionId: "session_1",
      state: "connected",
    })

    const heartbeat = await postJson<{
      id: string
      ok: boolean
      result: { ok: true }
    }>(`http://127.0.0.1:${bridge.port}/agent-bridge/heartbeat`, "POST", {
      id: "hb_1",
      method: "bridge.heartbeat",
      params: { sessionId: "session_1" },
    })
    expect(heartbeat.ok).toBe(true)
  })

  it("replaces active session with newest authenticate call", async () => {
    const bridge = await startBridge()
    await postJson(
      `http://127.0.0.1:${bridge.port}/agent-bridge/auth`,
      "POST",
      createAuthRequest("session_1")
    )
    await postJson(
      `http://127.0.0.1:${bridge.port}/agent-bridge/auth`,
      "POST",
      createAuthRequest("session_2")
    )

    expect(bridge.sessions.getSummary()).toMatchObject({
      sessionId: "session_2",
      state: "connected",
    })
  })

  it("forwards browser request from MCP to stream and responds", async () => {
    const bridge = await startBridge({ requestTimeoutMs: 10_000 })
    const authResponse = await postJson<{ id: string; ok: boolean }>(
      `http://127.0.0.1:${bridge.port}/agent-bridge/auth`,
      "POST",
      createAuthRequest("session_1")
    )
    expect(authResponse.ok).toBe(true)

    const streamResponse = await fetch(
      `http://127.0.0.1:${bridge.port}/agent-bridge/stream?sessionId=session_1`
    )
    expect(streamResponse.ok).toBe(true)

    const requestPromise = postJson<{
      id: string
      ok: boolean
      result: { currentPageId: string; pages: [] }
    }>(`http://127.0.0.1:${bridge.port}/agent-bridge/request`, "POST", {
      id: "req_1",
      method: "agent.list_pages",
    })

    const event = await readStreamRequest(streamResponse)
    expect(event?.event).toBe("request")
    expect(JSON.parse(event?.data ?? "{}")).toMatchObject({
      id: "req_1",
      method: "agent.list_pages",
    })

    await postJson(
      `http://127.0.0.1:${bridge.port}/agent-bridge/response`,
      "POST",
      {
        id: "req_1",
        ok: true,
        result: { currentPageId: "page_1", pages: [] },
      }
    )

    await expect(requestPromise).resolves.toMatchObject({
      id: "req_1",
      ok: true,
      result: { currentPageId: "page_1", pages: [] },
    })
  })

  it("returns unsupported bridge method error for unknown auth methods", async () => {
    const bridge = await startBridge()
    const response = await fetch(
      `http://127.0.0.1:${bridge.port}/agent-bridge/auth`,
      {
        body: JSON.stringify({
          id: "invalid_1",
          method: "bridge.nope",
        }),
        headers: { "content-type": "application/json" },
        method: "POST",
      }
    )

    const payload = (await response.json()) as {
      id: string
      ok: false
      error: { code: string }
    }
    expect(payload.ok).toBe(false)
    expect(payload.error.code).toBe(BridgeErrorCode.MethodNotFound)
  })

  it("times out MCP request if browser does not respond", async () => {
    const bridge = await startBridge({ requestTimeoutMs: 10 })
    await postJson(
      `http://127.0.0.1:${bridge.port}/agent-bridge/auth`,
      "POST",
      {
        ...createAuthRequest("session_1"),
        id: "auth_timeout",
      }
    )

    const streamPromise = fetch(
      `http://127.0.0.1:${bridge.port}/agent-bridge/stream?sessionId=session_1`
    )
    await streamPromise

    const response = await fetch(
      `http://127.0.0.1:${bridge.port}/agent-bridge/request`,
      {
        body: JSON.stringify({ id: "req_1", method: "agent.list_pages" }),
        headers: { "content-type": "application/json" },
        method: "POST",
      }
    )
    await expect(response.json()).resolves.toMatchObject({
      error: { code: BridgeErrorCode.Timeout },
    })
  })
})

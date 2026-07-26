import type * as Party from "partykit/server"
import { describe, expect, it, vi } from "vitest"

import DesignerBridgeServer, { type EditorConnectionState } from "../src/server"

const ROOM_ID = "9dc029ce-d777-4cc4-ac72-e732fff3798a"
const SECRET = "a".repeat(32)

function fixture(roomId = ROOM_ID) {
  const connections = new Map<string, Party.Connection<EditorConnectionState>>()
  const room = {
    env: {
      PARTYKIT_ALLOWED_ORIGINS: "https://designer.test",
      PARTYKIT_BRIDGE_SECRET: SECRET,
    },
    getConnection: (id: string) => connections.get(id),
    getConnections: () => connections.values(),
    id: roomId,
  } as unknown as Party.Room
  const createServer = () => new DesignerBridgeServer(room)
  const server = createServer()

  function connection(id: string) {
    let connectionState: Party.ConnectionState<EditorConnectionState> = null
    const value = {
      close: vi.fn(),
      id,
      send: vi.fn(),
      get state() {
        return connectionState
      },
      setState: vi.fn(
        (
          nextState:
            | EditorConnectionState
            | ((
                state: Party.ConnectionState<EditorConnectionState>
              ) => Party.ConnectionState<EditorConnectionState>)
            | null
        ) => {
          connectionState =
            typeof nextState === "function"
              ? nextState(connectionState)
              : nextState
          return connectionState
        }
      ),
    } as unknown as Party.Connection<EditorConnectionState>
    connections.set(id, value)
    return value
  }

  async function connect(
    value: Party.Connection<EditorConnectionState>,
    sessionId: string
  ) {
    await server.onConnect(value, {
      request: new Request(
        `https://realtime.test/parties/main/${roomId}?sessionId=${sessionId}&clientName=test&protocolVersion=0.2.0`,
        { headers: { origin: "https://designer.test" } }
      ),
    } as unknown as Party.ConnectionContext)
  }

  function request(body?: unknown, secret = SECRET) {
    return new Request(`https://realtime.test/parties/main/${roomId}`, {
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      headers: {
        authorization: `Bearer ${secret}`,
        "content-type": "application/json",
      },
      method: body === undefined ? "GET" : "POST",
    }) as unknown as Party.Request
  }

  return { connect, connection, createServer, request, server }
}

describe("PartyKit editor room", () => {
  it("enables Durable Object hibernation", () => {
    const { server } = fixture()

    expect(server.options).toEqual({ hibernate: true })
  })

  it("exposes a root health response without creating a room", async () => {
    const response = DesignerBridgeServer.onFetch(
      new Request("https://realtime.test/")
    )

    expect(response?.status).toBe(200)
    await expect(response?.json()).resolves.toEqual({
      protocolVersion: "0.3.0",
      service: "designer-realtime",
      status: "ok",
      transport: "partykit",
    })
  })

  it("correlates one HTTP command with the active browser response", async () => {
    const { connect, connection, request, server } = fixture()
    const browser = connection("browser-1")
    await connect(browser, "session-1")

    const pending = server.onRequest(
      request({ id: "request-1", method: "agent.create_node" })
    )
    await vi.waitFor(() => {
      expect(browser.send).toHaveBeenCalledWith(
        JSON.stringify({
          request: { id: "request-1", method: "agent.create_node" },
          type: "bridge.request",
        })
      )
    })

    await server.onMessage(
      JSON.stringify({
        response: { id: "request-1", ok: true, result: { created: true } },
        type: "bridge.response",
      }),
      browser
    )

    const response = await pending
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      id: "request-1",
      ok: true,
    })
  })

  it("recovers the active editor connection after the room wakes", async () => {
    const { connect, connection, createServer, request, server } = fixture()
    const browser = connection("browser-1")
    await connect(browser, "session-1")

    const awakenedServer = createServer()
    const summary = await awakenedServer.onRequest(request())
    expect(summary.status).toBe(200)
    await expect(summary.json()).resolves.toMatchObject({
      sessionId: "session-1",
      state: "connected",
    })

    const pending = awakenedServer.onRequest(
      request({ id: "request-after-wake", method: "agent.list_pages" })
    )
    await vi.waitFor(() => {
      expect(browser.send).toHaveBeenCalledWith(
        JSON.stringify({
          request: {
            id: "request-after-wake",
            method: "agent.list_pages",
          },
          type: "bridge.request",
        })
      )
    })
    await awakenedServer.onMessage(
      JSON.stringify({
        response: {
          id: "request-after-wake",
          ok: true,
          result: { pages: [] },
        },
        type: "bridge.response",
      }),
      browser
    )

    const response = await pending
    expect(response.status).toBe(200)
    expect(server).not.toBe(awakenedServer)
  })

  it("replaces the previous executor and rejects direct commands without the service secret", async () => {
    const { connect, connection, createServer, request, server } = fixture()
    const first = connection("browser-1")
    const second = connection("browser-2")
    await connect(first, "session-1")
    const awakenedServer = createServer()
    await awakenedServer.onConnect(second, {
      request: new Request(
        `https://realtime.test/parties/main/${ROOM_ID}?sessionId=session-2&clientName=test&protocolVersion=0.2.0`,
        { headers: { origin: "https://designer.test" } }
      ),
    } as unknown as Party.ConnectionContext)

    expect(first.close).toHaveBeenCalledWith(4000, "SESSION_REPLACED")
    const response = await awakenedServer.onRequest(
      request({ id: "request-2", method: "agent.list_pages" }, "wrong")
    )
    expect(response.status).toBe(401)
    expect(server).not.toBe(awakenedServer)
  })

  it("returns a structured disconnected response when no editor is connected", async () => {
    const { request, server } = fixture()
    const response = await server.onRequest(
      request({ id: "request-3", method: "agent.list_pages" })
    )

    expect(response.status).toBe(503)
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "BRIDGE_DISCONNECTED" },
      id: "request-3",
      ok: false,
    })
  })
})

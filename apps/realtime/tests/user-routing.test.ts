import type * as Party from "partykit/server"
import { SignJWT } from "jose"
import { describe, expect, it, vi } from "vitest"

import DesignerBridgeServer, { type EditorConnectionState } from "../src/server"

const ROOM_ID = "9dc029ce-d777-4cc4-ac72-e732fff3798a"
const SECRET = "s".repeat(32)
const TICKET_KEY = "t".repeat(32)
const OWNER_ID = "user-1"
const DOCUMENT_A = "550e8400-e29b-41d4-a716-446655440000"
const DOCUMENT_B = "1b671a64-40d5-491e-99b0-da01ff1f3341"
const CLIENT_A = "6ba7b810-9dad-41d1-80b4-00c04fd430c8"
const CLIENT_B = "7ba7b810-9dad-41d1-80b4-00c04fd430c8"

function fixture() {
  const connections = new Map<string, Party.Connection<EditorConnectionState>>()
  const storageValues = new Map<string, unknown>()
  const room = {
    env: {
      PARTYKIT_ALLOWED_ORIGINS: "https://designer.test",
      PARTYKIT_BRIDGE_SECRET: SECRET,
      PARTYKIT_TICKET_SIGNING_KEY_CURRENT: TICKET_KEY,
    },
    getConnection: (id: string) => connections.get(id),
    getConnections: () => connections.values(),
    id: ROOM_ID,
    storage: {
      get: async (key: string) => storageValues.get(key),
      put: async (key: string, value: unknown) => {
        storageValues.set(key, value)
      },
    },
  } as unknown as Party.Room
  const server = new DesignerBridgeServer(room)

  function connection(id: string) {
    let state: Party.ConnectionState<EditorConnectionState> = null
    const value = {
      close: vi.fn(() => connections.delete(id)),
      id,
      send: vi.fn(),
      get state() {
        return state
      },
      setState: vi.fn(
        (
          next:
            | EditorConnectionState
            | ((
                current: Party.ConnectionState<EditorConnectionState>
              ) => Party.ConnectionState<EditorConnectionState>)
            | null
        ) => {
          state = typeof next === "function" ? next(state) : next
          return state
        }
      ),
    } as unknown as Party.Connection<EditorConnectionState>
    connections.set(id, value)
    return value
  }

  async function ticket(input: {
    browserSessionId: string
    clientId: string
    documentId: string
    jti?: string
    title: string
  }) {
    const now = Math.floor(Date.now() / 1_000)
    return new SignJWT({
      bridgeRoomId: ROOM_ID,
      browserSessionId: input.browserSessionId,
      clientId: input.clientId,
      documentId: input.documentId,
      title: input.title,
    })
      .setProtectedHeader({ alg: "HS256", typ: "JWT" })
      .setAudience("designer-partykit")
      .setExpirationTime(now + 60)
      .setIssuedAt(now)
      .setIssuer("designer-agent")
      .setJti(input.jti ?? crypto.randomUUID())
      .setSubject(OWNER_ID)
      .sign(new TextEncoder().encode(TICKET_KEY))
  }

  async function connectEditor(input: {
    browserSessionId: string
    clientId: string
    connectionId: string
    documentId: string
    title: string
  }) {
    const browser = connection(input.connectionId)
    await server.onConnect(browser, {
      request: new Request(
        `https://realtime.test/parties/main/${ROOM_ID}?browserSessionId=${input.browserSessionId}&clientName=test&protocolVersion=0.3.0`,
        { headers: { origin: "https://designer.test" } }
      ),
    } as unknown as Party.ConnectionContext)
    await server.onMessage(
      JSON.stringify({
        ticket: await ticket(input),
        type: "bridge.authenticate",
      }),
      browser
    )
    return browser
  }

  function routerRequest(body: unknown) {
    return new Request(`https://realtime.test/parties/main/${ROOM_ID}`, {
      body: JSON.stringify(body),
      headers: {
        authorization: `Bearer ${SECRET}`,
        "content-type": "application/json",
      },
      method: "POST",
    }) as unknown as Party.Request
  }

  return { connectEditor, connection, routerRequest, server, ticket }
}

describe("authenticated user-room routing", () => {
  it("keeps multiple documents connected and follows focus then explicit selection", async () => {
    const { connectEditor, routerRequest, server } = fixture()
    const first = await connectEditor({
      browserSessionId: "browser-a",
      clientId: CLIENT_A,
      connectionId: "connection-a",
      documentId: DOCUMENT_A,
      title: "Design A",
    })
    const second = await connectEditor({
      browserSessionId: "browser-b",
      clientId: CLIENT_B,
      connectionId: "connection-b",
      documentId: DOCUMENT_B,
      title: "Design B",
    })

    await server.onMessage(
      JSON.stringify({
        focused: true,
        lastInteractionAt: 200,
        type: "bridge.presence",
        visible: true,
      }),
      first
    )
    await server.onMessage(
      JSON.stringify({
        focused: false,
        lastInteractionAt: 100,
        type: "bridge.presence",
        visible: true,
      }),
      second
    )

    const focused = await server.onRequest(
      routerRequest({
        routingKey: "routing-key-user-client-session",
        type: "router.resolve",
      })
    )
    await expect(focused.json()).resolves.toMatchObject({
      ok: true,
      resolution: {
        editor: { documentId: DOCUMENT_A },
        selectionSource: "focused",
      },
    })

    const selected = await server.onRequest(
      routerRequest({
        documentId: DOCUMENT_B,
        routingKey: "routing-key-user-client-session",
        type: "router.select",
      })
    )
    await expect(selected.json()).resolves.toMatchObject({
      ok: true,
      resolution: {
        editor: { documentId: DOCUMENT_B },
        selectionSource: "explicit",
      },
    })
    expect(first.close).not.toHaveBeenCalled()
    expect(second.close).not.toHaveBeenCalled()
  })

  it("rejects a replayed one-time browser ticket", async () => {
    const { connection, server, ticket } = fixture()
    const signed = await ticket({
      browserSessionId: "browser-a",
      clientId: CLIENT_A,
      documentId: DOCUMENT_A,
      jti: "one-time-ticket-id",
      title: "Design A",
    })
    const first = connection("connection-a")
    const replay = connection("connection-replay")
    for (const browser of [first, replay]) {
      await server.onConnect(browser, {
        request: new Request(
          `https://realtime.test/parties/main/${ROOM_ID}?clientName=test&protocolVersion=0.3.0`,
          { headers: { origin: "https://designer.test" } }
        ),
      } as unknown as Party.ConnectionContext)
      await server.onMessage(
        JSON.stringify({
          ticket: signed,
          type: "bridge.authenticate",
        }),
        browser
      )
    }

    expect(replay.close).toHaveBeenCalledWith(4003, "INVALID_TICKET")
  })

  it("replaces only the previous executor for the same document", async () => {
    const { connectEditor } = fixture()
    const designA = await connectEditor({
      browserSessionId: "browser-a",
      clientId: CLIENT_A,
      connectionId: "connection-a",
      documentId: DOCUMENT_A,
      title: "Design A",
    })
    const designB = await connectEditor({
      browserSessionId: "browser-b",
      clientId: CLIENT_B,
      connectionId: "connection-b",
      documentId: DOCUMENT_B,
      title: "Design B",
    })
    await connectEditor({
      browserSessionId: "browser-a-new",
      clientId: CLIENT_A,
      connectionId: "connection-a-new",
      documentId: DOCUMENT_A,
      title: "Design A",
    })

    expect(designA.close).toHaveBeenCalledWith(
      4000,
      "DOCUMENT_SESSION_REPLACED"
    )
    expect(designB.close).not.toHaveBeenCalled()
  })
})

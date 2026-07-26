import { act, renderHook } from "@testing-library/react"
import { createEditor } from "@open-pencil/core/editor"
import { afterEach, describe, expect, it, vi } from "vitest"

const sockets = vi.hoisted(
  () =>
    [] as Array<
      EventTarget & {
        close: ReturnType<typeof vi.fn>
        emitMessage(payload: unknown): void
        options?: Record<string, unknown>
        readyState: number
        send: ReturnType<typeof vi.fn>
      }
    >
)

vi.mock("partysocket", () => ({
  default: class FakePartySocket extends EventTarget {
    close = vi.fn()
    options: Record<string, unknown>
    readyState = 1
    send = vi.fn()

    constructor(options: Record<string, unknown>) {
      super()
      this.options = options
      sockets.push(this)
    }

    emitMessage(payload: unknown) {
      this.dispatchEvent(
        new MessageEvent("message", { data: JSON.stringify(payload) })
      )
    }
  },
}))

import { useAgentBridge } from "./useAgentBridge"

afterEach(() => {
  vi.unstubAllGlobals()
  sockets.splice(0)
})

describe("PartyKit agent bridge", () => {
  it("connects to a room and deduplicates a replayed mutation", async () => {
    const editor = createEditor()
    const roomId = "9dc029ce-d777-4cc4-ac72-e732fff3798a"
    const { result } = renderHook(() =>
      useAgentBridge(editor, {
        partykitHost: "realtime.test",
        roomId,
        sessionId: "session-1",
        transport: "partykit",
      })
    )
    const socket = sockets.at(-1)!

    act(() => {
      socket.dispatchEvent(new Event("open"))
      socket.emitMessage({
        protocolVersion: "0.2.0",
        roomId,
        sessionId: "session-1",
        type: "bridge.ready",
      })
    })
    expect(result.current.status).toBe("connected")

    const page = editor.graph.getNode(editor.state.currentPageId)
    const childrenBefore = page?.childIds.length ?? 0
    const request = {
      id: "request-1",
      method: "agent.create_node",
      params: { type: "RECTANGLE", x: 10, y: 20 },
    }
    act(() => {
      socket.emitMessage({ request, type: "bridge.request" })
      socket.emitMessage({ request, type: "bridge.request" })
    })
    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(
      editor.graph.getNode(editor.state.currentPageId)?.childIds
    ).toHaveLength(childrenBefore + 1)
    expect(socket.send).toHaveBeenCalledTimes(2)
    expect(JSON.parse(String(socket.send.mock.calls[0]?.[0]))).toMatchObject({
      response: { id: "request-1", ok: true },
      type: "bridge.response",
    })

    act(() => {
      socket.emitMessage({
        reason: "SESSION_REPLACED",
        type: "bridge.replaced",
      })
    })
    expect(result.current.status).toBe("replaced")
    expect(socket.close).toHaveBeenCalledWith(4000, "SESSION_REPLACED")
  })

  it("authenticates a user-scoped room without putting credentials in the socket query", async () => {
    const bridgeRoomId = "9dc029ce-d777-4cc4-ac72-e732fff3798a"
    const documentId = "550e8400-e29b-41d4-a716-446655440000"
    const clientId = "6ba7b810-9dad-41d1-80b4-00c04fd430c8"
    const fetchMock = vi.fn(async () =>
      Response.json({
        bridgeRoomId,
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
        protocolVersion: "0.3.0",
        ticket: "signed-ticket-value-that-is-long-enough",
      })
    )
    vi.stubGlobal("fetch", fetchMock)
    const editor = createEditor()
    const { result } = renderHook(() =>
      useAgentBridge(editor, {
        documentId,
        leaseCredential: {
          clientId,
          leaseToken: "l".repeat(32),
        },
        partykitHost: "realtime.test",
        routingMode: "user",
        sessionId: "browser-session-1",
        title: "Cloud design",
        transport: "partykit",
      })
    )
    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })
    const socket = sockets.at(-1)!
    expect(socket.options).toMatchObject({
      query: {
        browserSessionId: "browser-session-1",
        clientName: "open-pencil-react",
        protocolVersion: "0.3.0",
      },
      room: bridgeRoomId,
    })
    expect(
      (socket.options?.query as Record<string, unknown>).ticket
    ).toBeUndefined()
    expect(
      (socket.options?.query as Record<string, unknown>).leaseToken
    ).toBeUndefined()

    await act(async () => {
      socket.dispatchEvent(new Event("open"))
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(
      socket.send.mock.calls.some(
        ([value]) => JSON.parse(String(value)).type === "bridge.authenticate"
      )
    ).toBe(true)

    act(() => {
      socket.emitMessage({
        bridgeRoomId,
        browserSessionId: "browser-session-1",
        documentId,
        protocolVersion: "0.3.0",
        type: "bridge.ready",
      })
    })
    expect(result.current.status).toBe("connected")
    expect(
      socket.send.mock.calls.some(
        ([value]) => JSON.parse(String(value)).type === "bridge.presence"
      )
    ).toBe(true)
  })
})

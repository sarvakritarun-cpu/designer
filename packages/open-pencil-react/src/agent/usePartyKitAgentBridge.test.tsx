import { act, renderHook } from "@testing-library/react"
import { createEditor } from "@open-pencil/core/editor"
import { describe, expect, it, vi } from "vitest"

const sockets = vi.hoisted(
  () =>
    [] as Array<
      EventTarget & {
        close: ReturnType<typeof vi.fn>
        emitMessage(payload: unknown): void
        readyState: number
        send: ReturnType<typeof vi.fn>
      }
    >
)

vi.mock("partysocket", () => ({
  default: class FakePartySocket extends EventTarget {
    close = vi.fn()
    readyState = 1
    send = vi.fn()

    constructor() {
      super()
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
})

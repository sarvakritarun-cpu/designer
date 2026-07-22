import { act, renderHook } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { createEditor } from "@open-pencil/core/editor"

import { useAgentBridge } from "./useAgentBridge"

type FakeResponse = {
  ok: boolean
  json: () => Promise<unknown>
}

class FakeEventSource {
  #handlers = new Map<string, Array<(event: Event) => void>>()
  onerror: ((error: Event) => void) | null = null
  url: string

  constructor(url: string, instances: FakeEventSource[]) {
    this.url = url
    instances.push(this)
  }

  addEventListener(type: string, handler: (event: Event) => void | null) {
    if (!this.#handlers.has(type)) {
      this.#handlers.set(type, [])
    }
    this.#handlers.get(type)?.push(handler)
  }

  removeEventListener(type: string, handler: (event: Event) => void | null) {
    const handlers = this.#handlers.get(type)
    if (!handlers) {
      return
    }
    this.#handlers.set(
      type,
      handlers.filter((stored) => stored !== handler)
    )
  }

  dispatchEvent(event: Event): boolean {
    const handlers = this.#handlers.get(event.type)
    for (const handler of handlers ?? []) {
      handler(event)
    }
    if (event.type === "error" && this.onerror) {
      this.onerror(event)
    }
    return true
  }

  close() {
    this.dispatchEvent(new Event("close"))
  }

  emit(type: string, data?: string) {
    if (type === "open") {
      this.dispatchEvent(new Event("open"))
      return
    }

    if (type === "error") {
      this.dispatchEvent(new Event(type))
      return
    }

    this.dispatchEvent(new MessageEvent(type, { data }))
  }
}

describe("useAgentBridge", () => {
  const originalEventSource = globalThis.EventSource

  afterEach(() => {
    if (originalEventSource) {
      globalThis.EventSource = originalEventSource
    } else {
      // @ts-expect-error test environment cleanup
      delete globalThis.EventSource
    }
    vi.restoreAllMocks()
  })

  it("connects via SSE and deduplicates replayed mutation requests", async () => {
    const editor = createEditor()
    const streamInstances: FakeEventSource[] = []

    // EventSource is not available in all jsdom environments, so inject a local shim.
    globalThis.EventSource = class {
      constructor(url: string | URL) {
        return new FakeEventSource(String(url), streamInstances)
      }
    } as unknown as typeof EventSource

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (url, init) => {
        const target = String(url)
        const rawBody =
          typeof init?.body === "string" ? JSON.parse(init.body) : null
        const requestId = rawBody?.id ?? "unknown"

        const response = {
          ok: true,
          json: async () => {
            if (target.includes("/agent-bridge/auth")) {
              return {
                id: requestId,
                ok: true,
                result: {
                  heartbeatIntervalMs: 5_000,
                  sessionId: rawBody?.params?.sessionId ?? "session_1",
                },
              }
            }

            if (target.includes("/agent-bridge/heartbeat")) {
              return {
                id: requestId,
                ok: true,
                result: { ok: true },
              }
            }

            if (target.includes("/agent-bridge/response")) {
              return {
                id: requestId,
                ok: true,
                result: { ok: true },
              }
            }

            return {
              id: requestId,
              ok: true,
              result: {},
            }
          },
        } satisfies FakeResponse

        return response as unknown as Response
      })

    const { result } = renderHook(() =>
      useAgentBridge(editor, {
        url: "http://127.0.0.1:7631",
      })
    )

    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(streamInstances).toHaveLength(1)

    act(() => {
      streamInstances[0]?.emit("open")
    })
    expect(result.current.status).toBe("connected")

    const page = editor.graph.getNode(editor.state.currentPageId)
    const childCountBefore = page?.childIds.length ?? 0
    act(() => {
      const request = {
        id: "req_create_node",
        method: "agent.create_node",
        params: { type: "RECTANGLE", x: 12, y: 24 },
      }
      streamInstances[0]?.emit("request", JSON.stringify(request))
      streamInstances[0]?.emit("request", JSON.stringify(request))
    })
    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })

    const responseCalls = fetchSpy.mock.calls.filter(([rawUrl]) =>
      String(rawUrl).includes("/agent-bridge/response")
    )
    expect(responseCalls).toHaveLength(2)

    const responsePayload = JSON.parse(String(responseCalls[0]?.[1]?.body))
    expect(responsePayload.id).toBe("req_create_node")
    expect(responsePayload.ok).toBe(true)
    expect(responsePayload.result).toMatchObject({
      createdNodeId: expect.any(String),
      success: true,
    })
    expect(
      editor.graph.getNode(editor.state.currentPageId)?.childIds
    ).toHaveLength(childCountBefore + 1)
    expect(result.current.status).toBe("connected")
  })
})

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

  it("connects via SSE and remains stable on stream request events", async () => {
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

    act(() => {
      const request = {
        id: "req_list_pages",
        method: "agent.list_pages",
      }
      streamInstances[0]?.emit("request", JSON.stringify(request))
    })

    const responseCall = fetchSpy.mock.calls.find(([rawUrl]) =>
      String(rawUrl).includes("/agent-bridge/response")
    )
    expect(responseCall).toBeTruthy()

    const responsePayload = JSON.parse(String(responseCall?.[1]?.body))
    expect(responsePayload.id).toBe("req_list_pages")
    expect(responsePayload.ok).toBe(true)
    expect(responsePayload.result).toMatchObject({
      currentPageId: editor.state.currentPageId,
      pages: expect.any(Array),
    })
    expect(result.current.status).toBe("connected")
  })
})

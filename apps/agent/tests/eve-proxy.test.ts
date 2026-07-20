import { afterEach, describe, expect, it, vi } from "vitest"

import { proxyEveRequest, type EveProxyFetch } from "../agent/lib/eve-proxy"

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

describe("Eve same-origin proxy", () => {
  it("forwards the request body, query, and caller headers", async () => {
    let forwardedBody = ""
    const fetchImpl = vi.fn<EveProxyFetch>(async (target, init) => {
      forwardedBody = await new Response(init.body).text()
      expect(target.toString()).toBe(
        "https://designer.test/eve/v1/session?source=assistant"
      )
      expect(init.method).toBe("POST")
      expect(init.duplex).toBe("half")
      expect(new Headers(init.headers).get("cookie")).toBe("session=test")
      expect(new Headers(init.headers).get("host")).toBeNull()
      expect(new Headers(init.headers).get("content-length")).toBeNull()

      return Response.json(
        { ok: true },
        {
          headers: { "x-eve-session-id": "session_1" },
          status: 202,
        }
      )
    })
    const request = new Request(
      "https://designer.test/api/agent/eve/v1/session?source=assistant",
      {
        body: JSON.stringify({ message: "hello" }),
        headers: {
          "content-length": "19",
          "content-type": "application/json",
          cookie: "session=test",
          host: "untrusted.test",
        },
        method: "POST",
      }
    )

    const response = await proxyEveRequest(request, ["session"], fetchImpl)

    expect(fetchImpl).toHaveBeenCalledOnce()
    expect(forwardedBody).toBe('{"message":"hello"}')
    expect(response.status).toBe(202)
    expect(response.headers.get("x-eve-session-id")).toBe("session_1")
    await expect(response.json()).resolves.toEqual({ ok: true })
  })

  it("replaces caller authorization with a short-lived internal user token", async () => {
    vi.stubEnv(
      "EVE_INTERNAL_AUTH_SECRET",
      "test-secret-that-is-long-enough-for-hs256-signing"
    )
    const fetchImpl = vi.fn<EveProxyFetch>(async (_target, init) => {
      const authorization = new Headers(init.headers).get("authorization")
      expect(authorization).toMatch(/^Bearer ey/)
      expect(authorization).not.toBe("Bearer caller-controlled")
      return new Response(null, { status: 204 })
    })

    const response = await proxyEveRequest(
      new Request("https://designer.test/api/agent/eve/v1/session", {
        headers: { authorization: "Bearer caller-controlled" },
        method: "POST",
      }),
      ["session"],
      fetchImpl,
      {
        ownerId: "user_123",
        userEmail: "designer@example.com",
        userName: "Designer",
      }
    )

    expect(response.status).toBe(204)
  })

  it("streams upstream responses without stale transport headers", async () => {
    const encoder = new TextEncoder()
    const fetchImpl = vi.fn<EveProxyFetch>(async () => {
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(encoder.encode("event: ready\n"))
          controller.enqueue(encoder.encode("data: {}\n\n"))
          controller.close()
        },
      })

      return new Response(body, {
        headers: {
          "content-encoding": "gzip",
          "content-length": "999",
          "content-type": "text/event-stream",
        },
      })
    })
    const request = new Request(
      "https://designer.test/api/agent/eve/v1/stream/run_1"
    )

    const response = await proxyEveRequest(
      request,
      ["stream", "run_1"],
      fetchImpl
    )

    expect(response.headers.get("content-encoding")).toBeNull()
    expect(response.headers.get("content-length")).toBeNull()
    expect(response.headers.get("content-type")).toContain("text/event-stream")
    expect(await response.text()).toBe("event: ready\ndata: {}\n\n")
  })

  it("does not attach a request body to GET requests", async () => {
    const fetchImpl = vi.fn<EveProxyFetch>(async (_target, init) => {
      expect(init.body).toBeUndefined()
      expect(init.duplex).toBeUndefined()
      return new Response(null, { status: 204 })
    })

    const response = await proxyEveRequest(
      new Request("https://designer.test/api/agent/eve/v1/info"),
      ["info"],
      fetchImpl
    )

    expect(response.status).toBe(204)
  })

  it("returns a non-cacheable 502 when Eve cannot be reached", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined)
    const fetchImpl = vi.fn<EveProxyFetch>(async () => {
      throw new Error("connection failed")
    })

    const response = await proxyEveRequest(
      new Request("https://designer.test/api/agent/eve/v1/session", {
        body: "{}",
        method: "POST",
      }),
      ["session"],
      fetchImpl
    )

    expect(response.status).toBe(502)
    expect(response.headers.get("cache-control")).toBe("no-store")
    await expect(response.json()).resolves.toEqual({
      error: "The agent service is unavailable.",
    })
  })
})

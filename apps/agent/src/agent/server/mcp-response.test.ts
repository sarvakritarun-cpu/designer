import { describe, expect, it } from "vitest"

import { withMcpCors } from "./mcp-response"

describe("MCP response headers", () => {
  it("exposes the OAuth challenge to browser clients", () => {
    const response = withMcpCors(
      new Response(null, {
        headers: {
          "www-authenticate":
            'Bearer resource_metadata="https://designer.test/.well-known/oauth-protected-resource"',
        },
        status: 401,
      })
    )

    expect(response.status).toBe(401)
    expect(response.headers.get("access-control-allow-origin")).toBe("*")
    expect(response.headers.get("access-control-expose-headers")).toBe(
      "content-type, mcp-session-id, www-authenticate"
    )
    expect(response.headers.get("www-authenticate")).toContain(
      "resource_metadata"
    )
  })
})

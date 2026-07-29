export function withMcpCors(response: Response) {
  const headers = new Headers(response.headers)
  headers.set("access-control-allow-origin", "*")
  headers.set(
    "access-control-expose-headers",
    "content-type, mcp-session-id, www-authenticate"
  )
  return new Response(response.body, {
    headers,
    status: response.status,
    statusText: response.statusText,
  })
}

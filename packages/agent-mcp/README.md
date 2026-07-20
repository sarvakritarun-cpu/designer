# Agent MCP

`@workspace/agent-mcp` is the MCP server and browser bridge package used by Designer for external agent runtimes (Codex, Claude, Cursor).

The transport layer is HTTP + SSE only. The bridge exposes a tiny read-only RPC surface for one active editor session.

## Architecture

```text
Codex / Claude / Cursor
        |
        | MCP stdio or streamable HTTP
        v
Agent MCP Server (stdio process)
        |
        | HTTP: /agent-bridge/*
        v
Browser Bridge Endpoint (local or PartyKit)
        |
        | SSE events + HTTP POST handoff
        v
React editor tab (useAgentBridge)
        |
        | read-only handler layer
        v
OpenPencil editor model
```

## Local endpoints

The HTTP bridge exposes:

- `POST /agent-bridge/auth`
- `POST /agent-bridge/heartbeat`
- `POST /agent-bridge/request`
- `POST /agent-bridge/response`
- `GET /agent-bridge/stream?sessionId=<session>`
- `GET /agent-bridge/session`

`/agent-bridge/stream` is an SSE connection for MCP->browser requests.
`/agent-bridge/request` and `/agent-bridge/response` carry request/response payloads.

## Package boundaries

- `packages/agent-mcp` owns MCP startup, tool registration, bridge session coordinator, and request/response protocol validation.
- `packages/open-pencil-react/src/agent` owns the browser-side bridge client and read tool handlers.
- `apps/agent/src/agent` owns runtime wiring and status wiring in the app.

## Local development

Start the MCP server:

```sh
bun run start:stdio
```

Start the Next app:

```sh
bun -F agent dev
```

Defaults:

- Bridge URL: `http://127.0.0.1:7631`
- Optional remote bridge URL env: `AGENT_MCP_BRIDGE_URL` (example: `https://...`)
- Bridge host/port env: `AGENT_MCP_BRIDGE_HOST`, `AGENT_MCP_BRIDGE_PORT`
- Browser URL env: `NEXT_PUBLIC_AGENT_MCP_BRIDGE_URL`
- Heartbeat env: `AGENT_MCP_HEARTBEAT_INTERVAL_MS`
- Request timeout env: `AGENT_MCP_REQUEST_TIMEOUT_MS`

## Cloudflare deployment

The public Streamable HTTP MCP endpoint and browser SSE bridge are deployed as a
Cloudflare Worker. A Durable Object coordinates the single active editor bridge
session, while each MCP request creates an isolated MCP server instance.

Production endpoints:

- MCP: `https://designer-agent-mcp.sarvakrit-arun.workers.dev/mcp`
- Browser bridge: `https://designer-agent-mcp.sarvakrit-arun.workers.dev/agent-bridge/*`
- Health: `https://designer-agent-mcp.sarvakrit-arun.workers.dev/health`

Deployment commands:

```sh
bun run types:worker
bun run deploy:dry-run
bun run deploy
```

The Worker is public and intentionally has no authentication layer.

The deployed MCP and bridge endpoints intentionally have no authentication layer.

## Current scope

Included:

- Workspace package setup.
- TypeScript, Vitest, ESLint, and tsdown config.
- Protocol constants and zod schemas.
- MCP stdio entrypoint with `ping` and `server_info`.
- HTTP/SSE bridge server for local browser sessions.
- One active editor session with heartbeat + replace behavior.
- Read-only MCP tools: `describe_scene`, `describe_selection`, `get_node`,
  `get_image`, and `list_pages`. Image fills expose their asset hashes, while
  `get_image` and `export_image` return viewable MCP image content blocks.
- Undoable mutation tools for node creation, deletion, property updates, batch
  updates, and complete editable design trees.
- Creative wrappers for text, fonts, fills, strokes, effects, images, icons,
  export, and page analysis.
- `validate_design`, a non-mutating social-post preflight for hierarchy,
  typography, spacing, contrast, balance, containment, and color discipline.
  `render_design` runs the same gate before contacting the editor bridge, so a
  failed design cannot partially mutate the canvas.

Not included:

- AuthN/Z and multi-tenant routing.

## Protocol contract

```ts
type BridgeRequest = {
  id: string
  method: string
  params?: unknown
}

type BridgeResponse =
  | { id: string; ok: true; result: unknown }
  | { id: string; ok: false; error: { code: string; message: string } }
```

Every request must receive one response with a matching `id`. Unknown methods and malformed payloads return structured bridge errors.

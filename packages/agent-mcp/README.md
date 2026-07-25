# Agent MCP

`@workspace/agent-mcp` is the MCP server and browser bridge package used by Designer for external agent runtimes (Codex, Claude, Cursor).

The package provides the shared 37-tool catalog plus stdio and local HTTP
compatibility launchers. Production HTTP is served by xMCP from the Designer
Next.js deployment. The selected browser transport is either the room-scoped
PartyKit WebSocket bridge or the temporary PostgreSQL/SSE rollback bridge.

## Architecture

```text
Codex / Claude / Cursor
        |
        | MCP stdio or streamable HTTP
        v
Agent MCP catalog (xMCP)
        |
        | authenticated HTTP to one room
        v
PartyKit room (one local design)
        |
        | bidirectional WebSocket
        v
React editor tab (useAgentBridge)
        |
        | idempotent handler layer
        v
OpenPencil editor model
```

## Legacy local endpoints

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

## Production deployment

The public Streamable HTTP MCP endpoint is served by `apps/agent`. Configure it
with a room-bearing URL copied from the editor:

Production endpoints:

- MCP: `https://designer.sarvakrit.com/mcp?room=<uuid-v4>`
- PartyKit: `https://realtime.designer.sarvakrit.com/parties/main/<uuid-v4>`
- Health: `https://designer.sarvakrit.com/health`

Required bridge variables:

```text
NEXT_PUBLIC_AGENT_BRIDGE_TRANSPORT=partykit
NEXT_PUBLIC_PARTYKIT_HOST=realtime.designer.sarvakrit.com
PARTYKIT_HOST=realtime.designer.sarvakrit.com
PARTYKIT_BRIDGE_SECRET=<matching PartyKit service secret>
```

The PartyKit browser connection is public in v1 and uses an opaque room UUID as
a capability. Only xMCP can submit HTTP commands because it supplies the
server-only service secret.

After applying the migration to a dedicated test database, run the live
coordinator suite with:

```sh
DATABASE_URL=... DATABASE_DIRECT_URL=... bun --filter agent test:bridge:postgres
```

## Cloudflare rollback

The Worker, Wrangler configuration, and Durable Object remain deployable only as
the migration rollback target. Keep them for seven days after production cutover;
they are not the production default. To restore the old service, route the custom
domain and the two endpoint environment overrides back to the Worker.

## Current scope

Included:

- Workspace package setup.
- TypeScript, Vitest, ESLint, and tsdown config.
- Protocol constants and zod schemas.
- MCP stdio entrypoint with `ping` and `server_info`.
- HTTP/SSE bridge server for local browser sessions.
- One active editor session with heartbeat + replace behavior.
- Read MCP tools: `describe_scene`, `describe_selection`, `get_node`,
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

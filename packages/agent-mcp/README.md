# Agent MCP

`@workspace/agent-mcp` is the MCP server and browser bridge package used by Designer for external agent runtimes (Codex, Claude, Cursor).

The package provides the shared 37-tool catalog plus stdio and local HTTP
compatibility launchers. Production HTTP is served by xMCP from the Designer
Next.js deployment, while the browser bridge coordinates one active editor
session through Postgres.

## Architecture

```text
Codex / Claude / Cursor
        |
        | MCP stdio or streamable HTTP
        v
Agent MCP catalog (xMCP or stdio)
        |
        | HTTP: /agent-bridge/*
        v
Browser Bridge Endpoint (Next.js + Postgres, or local launcher)
        |
        | SSE events + HTTP POST handoff
        v
React editor tab (useAgentBridge)
        |
        | idempotent handler layer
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

## Vercel deployment

The public Streamable HTTP MCP endpoint and authenticated browser SSE bridge are
served by `apps/agent`. xMCP provides the Next.js adapter and Postgres stores
durable sessions, requests, responses, concurrency limits, and rate limits.

Production endpoints:

- MCP: `https://designer.sarvakrit.com/mcp`
- Browser bridge: `https://designer.sarvakrit.com/agent-bridge/*`
- Health: `https://designer.sarvakrit.com/health`

Required database variables:

```text
DATABASE_URL=<pooled or ordinary application connection>
DATABASE_DIRECT_URL=<same database using a direct session connection>
# Or, on Vercel Postgres:
DATABASE_URL_UNPOOLED=<same database using an unpooled connection>
```

`DATABASE_DIRECT_URL` must support session-level `LISTEN/NOTIFY`. When it is
unset, the Vercel-provided `DATABASE_URL_UNPOOLED` variable is used. Browser auth,
heartbeat, response, and stream routes require the existing Better Auth session.
The MCP endpoint, compatibility request route, health, and session status remain
public during the beta.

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

# Agent MCP

`@workspace/agent-mcp` is the MCP and local bridge package for external agent harnesses such as Codex, Claude, and Cursor.

Phase 1 and Phase 2 provide a local MCP stdio server plus a local browser
WebSocket bridge. The bridge connects one active React editor tab to
external MCP clients. Design read and mutation tools start in later phases.

## Architecture

```plain text
Codex / Claude / Cursor
        |
        | MCP stdio or streamable HTTP
        v
Agent MCP Server
        |
        | WebSocket RPC bridge
        v
React editor tab
        |
        | React adapter hooks
        v
OpenPencil core editor
```

## Package boundaries

- `packages/agent-mcp` owns MCP startup, tool registration, bridge sessions, auth, protocol validation, and server-side forwarding.
- `packages/open-pencil-react/src/agent` will own active-editor bridge handlers in a later phase.
- `apps/web/src/agent` will own product wiring and visible connection status in a later phase.

## Local development

Start the MCP server:

```sh
bun run start:stdio
```

Start the web app:

```sh
bun -F web dev
```

Defaults:

- Bridge URL: `ws://127.0.0.1:7631`
- Server host/port env: `AGENT_MCP_BRIDGE_HOST`, `AGENT_MCP_BRIDGE_PORT`
- Web URL env: `VITE_AGENT_MCP_BRIDGE_URL`
- Heartbeat env: `AGENT_MCP_HEARTBEAT_INTERVAL_MS`
- Request timeout env: `AGENT_MCP_REQUEST_TIMEOUT_MS`

The bridge is intended for local development and binds to `127.0.0.1` by
default. Browser connections are accepted from local origins.

## Phase 1-2 scope

Included:

- Workspace package scaffold.
- TypeScript, Vitest, ESLint, and tsdown config.
- Protocol constants and zod schemas.
- MCP stdio entrypoint with `ping` and `server_info`.
- WebSocket bridge server for local browser sessions.
- One active editor session for v1.
- Heartbeat, reconnect support, and live bridge status metadata.

Not included:

- Design tools.
- Document mutations.
- HTTP MCP transport.
- Multi-session SaaS routing.

## Protocol contract

The bridge uses JSON-RPC-style request/response messages.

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

Every request must receive exactly one response with the same `id`. Unknown methods and malformed payloads must return structured errors in later phases.

## First implementation milestone

The first useful product milestone is:

```plain text
External harness connects to MCP
+ editor bridge is connected
+ describe_scene works
+ set_node_props works
+ undo_agent_action works
```

Do not build `render_design` before the read/mutate/undo loop is reliable.

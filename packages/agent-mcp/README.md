# Agent MCP

`@workspace/agent-mcp` is the MCP and local bridge package for external agent harnesses such as Codex, Claude, and Cursor.

Phase 0 is scaffold and protocol only. It does not start an MCP server, open a WebSocket, connect to the React editor, or mutate documents.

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

## Phase 0 scope

Included:

- Workspace package scaffold.
- TypeScript, Vitest, ESLint, and tsdown config.
- Protocol constants and zod schemas.
- Placeholder folders for future server, auth, bridge, tools, prompts, and tests.

Not included:

- Real MCP stdio server.
- Real HTTP server.
- WebSocket runtime.
- React editor bridge.
- Design tools.
- Document mutations.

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

# Designer

Designer is a Vite + React canvas editor with a local Eve design agent. The AI
chat runs in the editor, streams through a same-origin proxy to the separate
Next.js agent service, and changes the editable canvas through Designer MCP.

## Requirements

- Node.js 24 or newer
- Bun 1.3.14
- An OpenAI API key

This MVP uses the OpenAI provider directly. It does not require AI Gateway.

## Run the AI design flow

Install dependencies:

```bash
bun install
```

Create the local environment files:

```bash
cp apps/agent/.env.example apps/agent/.env.local
cp apps/web/.env.example apps/web/.env.local
```

Set `OPENAI_API_KEY` in `apps/agent/.env.local`, then start the editor, Eve
service, and Designer MCP server together:

```bash
bun run dev
```

Open `http://localhost:5173`. Wait until the assistant header says **Agent
connected**, then submit a design prompt. The services use these defaults:

| Service       | Address                     |
| ------------- | --------------------------- |
| Vite editor   | `http://localhost:5173`     |
| Next.js + Eve | `http://127.0.0.1:3001`     |
| Designer MCP  | `http://127.0.0.1:7631/mcp` |

The browser calls `/api/agent/eve/v1/*`. Vite proxies that prefix to the
Next.js service without buffering the streamed response. Set
`DESIGNER_AGENT_ORIGIN` when the agent service is not running on port 3001.

## MVP behavior

- Creates one editable 1080 × 1080 Instagram design per request.
- Uses text, shapes, gradients, effects, and Iconify vector icons.
- Places a new frame 120 px to the right of existing top-level frames.
- Reviews one preview and applies at most one correction pass.
- Keeps already-applied canvas changes if a generation is cancelled.
- Starts a fresh chat session after a browser refresh.
- Exposes only the bounded Designer MCP workflow; Eve shell, filesystem, and
  web tools are disabled.

The canvas bridge must be connected before chat submission is enabled. Chat
messages show agent progress; the live canvas remains the source of truth for
design changes.

## Verification

```bash
bun --filter agent lint
bun --filter web lint
bun run typecheck
bun run test
bun run build
```

## Deployment boundary

The current MVP intentionally has no end-user authentication and is meant for
a trusted single-machine or internal environment. Do not expose the Eve or MCP
ports directly to the public internet. In a deployed environment, route
`/api/agent/*` at the Designer origin to the Next.js service and preserve
streaming. Authentication, tenant isolation, durable chat recovery, asset
generation, and publishing are outside this MVP.

For a trusted production-like host, build and start both the Next.js gateway
and its compiled Eve runtime with:

```bash
bun --filter agent build
bun --filter agent start
```

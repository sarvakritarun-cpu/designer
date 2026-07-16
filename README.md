# Designer

Designer is a Vite + React canvas editor with a local Eve design agent. The AI
chat runs in the editor, streams through a same-origin proxy to the separate
Next.js agent service, and changes the editable canvas through Designer MCP.

## Requirements

- Node.js 24 or newer
- Bun 1.3.14
- An Azure Foundry `gpt-5.5` deployment with either Microsoft Entra access or
  an Azure OpenAI API key

This MVP calls Azure Foundry's GA `/openai/v1/responses` endpoint directly. It
uses the `gpt-5.5` Responses deployment and does not require an `api-version`
query parameter or AI Gateway.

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

For local Microsoft Entra authentication, run `az login` and leave
`AZURE_OPENAI_API_KEY` and `OPENAI_API_KEY` empty. To use key authentication,
set either key in `apps/agent/.env.local`; the Azure-specific variable takes
precedence. The example environment file already contains the Azure Foundry v1
base URL, token scope, and deployment name. Then start the editor, Eve service,
and Designer MCP server together:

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
- Validates design fundamentals before canvas mutation.
- Reviews the exported preview and applies at most two correction passes.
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

## Vercel deployment

The repository is connected to two Vercel projects:

| Project          | Root directory | Responsibility                          |
| ---------------- | -------------- | --------------------------------------- |
| `designer-web`   | `apps/web`     | Vite editor and same-origin agent proxy |
| `designer-agent` | `apps/agent`   | Next.js and Eve runtime                 |

`apps/web/vercel.json` forwards `/api/agent/*` to the production agent service
without caching streamed responses. The browser continues to use
`/api/agent/eve/v1/*`; it does not need the agent origin in client-side
configuration.

The agent workspace disables Turbo caching for its build task. `withEve()`
generates Vercel Build Output services and routes as build side effects, so the
agent build must run on every deployment rather than replaying cached Next.js
artifacts without the Eve service bundle.

On Vercel, the agent build runs Next.js only and lets `withEve()` build Eve as
a Vercel service. Outside Vercel, the same build command runs `eve build`
before `next build` so `next start` can proxy to the local production runtime.

Configure these server-side variables on `designer-agent` before using chat:

```text
AZURE_OPENAI_API_KEY=<optional Azure Foundry API key>
OPENAI_API_KEY=<optional legacy key variable>
OPENAI_BASE_URL=https://sarvakritarun-9498-resource.services.ai.azure.com/openai/v1
AZURE_AI_DEPLOYMENT=gpt-5.5
AZURE_OPENAI_TOKEN_SCOPE=https://ai.azure.com/.default
DESIGNER_MCP_URL=https://mcp.designer.sarvakrit.com/mcp
EVE_ALLOW_ANONYMOUS=true
```

`DESIGNER_MCP_URL=http://127.0.0.1:7631/mcp` is only valid for local
development. A Vercel deployment cannot reach the MCP server on a developer
machine through that address.

Configure these build-time variables on `designer-web`:

```text
VITE_AI_ASSISTANT_DOCK_ENABLED=true
VITE_AGENT_MCP_BRIDGE_ENABLED=true
VITE_AGENT_MCP_BRIDGE_URL=https://mcp.designer.sarvakrit.com
```

The browser bridge value is the service origin because the client appends
`/agent-bridge/*`. Eve uses the separate `/mcp` endpoint. Set
`EVE_ALLOW_ANONYMOUS=false` to disable public browser sessions without a code
change.

Deploy the agent from the repository root:

```bash
vercel deploy --prod
```

## MVP deployment boundary

The current MVP intentionally enables anonymous Eve sessions when
`EVE_ALLOW_ANONYMOUS=true` and is meant for a trusted internal environment.
Do not expose the agent or MCP service without an appropriate network
boundary. Authentication, tenant isolation, durable chat recovery, asset
generation, and publishing are outside this MVP.

For a trusted production-like host, build and start both the Next.js gateway
and its compiled Eve runtime with:

```bash
bun --filter agent build
bun --filter agent start
```

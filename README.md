# Designer

Designer is a single Next.js app that serves the React canvas editor, the Eve
design agent, and the same-origin agent API. The AI chat streams through
`/api/agent/eve/v1/*` and changes the editable canvas through Designer MCP.

## Requirements

- Node.js 24 or newer
- Bun 1.3.14
- An Azure Foundry `Kimi-K2.6` deployment and Azure OpenAI API key

This MVP calls Azure Foundry's GA `/openai/v1/responses` endpoint directly. It
uses the `Kimi-K2.6` Responses deployment and does not require an `api-version`
query parameter or AI Gateway.

## Run the AI design flow

Install dependencies:

```bash
bun install
```

Create the local environment file:

```bash
cp apps/agent/.env.example apps/agent/.env.local
```

Set `OPENAI_API_KEY` in `apps/agent/.env.local`, then fill the auth, storage,
and optional media API secrets your environment needs. If your Azure Foundry
resource uses Microsoft Entra authentication instead of static API keys, set
`AZURE_FOUNDRY_AUTH_MODE=entra` and authenticate locally with `az login` or
another `DefaultAzureCredential` source. The app supplies local defaults for
the Azure Foundry v1 base URL, deployment name, local MCP URL, and browser
bridge URL.

Start the Next app, Eve service, and Designer MCP server together:

```bash
bun run dev
```

Open `http://127.0.0.1:3001`. Wait until the assistant header says **Agent
connected**, then submit a design prompt. The services use these defaults:

| Service        | Address                     |
| -------------- | --------------------------- |
| Next.js app    | `http://127.0.0.1:3001`     |
| Designer MCP   | `http://127.0.0.1:7631/mcp` |
| Browser bridge | `http://127.0.0.1:7631`     |

The browser calls `/api/agent/eve/v1/*`. A streaming Next.js route forwards
that stable browser contract to Eve's `/eve/v1/*` service routes without a
separate frontend deployment.

## MVP behavior

- Creates one editable 1080 x 1080 Instagram design per request.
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
bun --filter agent typecheck
bun --filter agent test
bun run typecheck
bun run test
bun run build
```

## Vercel deployment

The surviving deployable app is the `apps/agent` Next.js workspace. It serves
the editor UI, Next routes, and Eve runtime from one origin.

The agent workspace disables Turbo caching for its build task. `withEve()`
generates Vercel Build Output services and routes as build side effects, so the
agent build must run on every deployment rather than replaying cached Next.js
artifacts without the Eve service bundle.

On Vercel, the agent build runs Next.js only and lets `withEve()` build Eve as
a Vercel service. Outside Vercel, the same build command runs `eve build`
before `next build` so `next start` can proxy to the local production runtime.

Configure these variables on the `apps/agent` deployment before using chat and
authentication:

```text
OPENAI_API_KEY=<Azure Foundry or OpenAI-compatible API key>
DATABASE_URL=<Postgres connection URL>
BETTER_AUTH_SECRET=<high-entropy Better Auth secret>
GOOGLE_CLIENT_ID=<Google OAuth client ID>
GOOGLE_CLIENT_SECRET=<Google OAuth client secret>
RESEND_API_KEY=<Resend API key>
AUTH_EMAIL_FROM=Sarvakrit Designer <auth@example.com>
BLOB_READ_WRITE_TOKEN=<Vercel Blob token>
CRON_SECRET=<asset cleanup bearer secret>
```

For Azure Foundry resources that require Microsoft Entra authentication, set
`AZURE_FOUNDRY_AUTH_MODE=entra` instead of relying on the API key header. Vercel
deployments using Entra also need Azure credential variables such as
`AZURE_TENANT_ID`, `AZURE_CLIENT_ID`, and `AZURE_CLIENT_SECRET`, or an equivalent
managed identity/workload identity setup.

Optional integrations are enabled by adding their API key:

```text
TAVILY_API_KEY=<web search/extract tools>
PEXELS_API_KEY=<stock image search/import tools>
RECRAFT_API_KEY=<vector artwork generation tool>
```

`BETTER_AUTH_URL`, `OPENAI_BASE_URL`, `AZURE_AI_DEPLOYMENT`,
`AZURE_FOUNDRY_AUTH_MODE`, `DESIGNER_MCP_URL`, `DESIGNER_ALLOWED_ORIGINS`, and
`NEXT_PUBLIC_AGENT_MCP_BRIDGE_URL` remain supported as advanced overrides. The
default local MCP/bridge target is `127.0.0.1:7631`; Vercel production defaults
to `https://mcp.designer.sarvakrit.com`. Feature-flag env vars are no longer
used; assistant UI, bridge connection, and image attachments are normal app
behavior.

Deploy from the repository root:

```bash
vercel deploy --prod
```

## Deployment boundary

Designer requires Better Auth for the app and protected API routes. Keep the
agent, MCP service, and external media keys behind the authenticated deployment
boundary.

For a trusted production-like host, build and start both the Next.js gateway
and its compiled Eve runtime with:

```bash
bun --filter agent build
bun --filter agent start
```

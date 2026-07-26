# Designer

Designer is a single Next.js app that serves the React canvas editor, the Eve
design agent, and the same-origin agent API. The AI chat streams through
`/api/agent/eve/v1/*` and changes the editable canvas through Designer MCP.

## Requirements

- Node.js 24 or newer
- Bun 1.3.14
- A Vercel AI Gateway account with access to `moonshotai/kimi-k3`

Designer sends Eve model requests through Vercel AI Gateway using the AI SDK's
`moonshotai/kimi-k3` model identifier. Gateway centralizes model authentication,
usage reporting, budgets, and provider routing without a provider-specific
client or endpoint. Gateway routing is restricted to Moonshot AI and Novita so
the application cannot silently fail over to an unapproved provider.

## Run the AI design flow

Install dependencies:

```bash
bun install
```

Create the local environment file:

```bash
cp apps/agent/.env.example apps/agent/.env.local
```

Set `AI_GATEWAY_API_KEY` in `apps/agent/.env.local` and keep
`AI_GATEWAY_MODEL=moonshotai/kimi-k3`, then fill the auth, storage, and optional
media API secrets your environment needs. Startup validates the model so local,
preview, and production use the same reviewed routing and context limit. The app
supplies local defaults for the MCP URL and browser bridge URL.

Verify Gateway authentication and streaming before starting the full app:

```bash
bun --cwd apps/agent run ai:smoke
```

The smoke command streams a response from `moonshotai/kimi-k3`, then prints token
usage and the finish reason.

Start the Next app, Eve service, Designer MCP server, and PartyKit realtime
bridge together:

```bash
bun run dev
```

Open `http://127.0.0.1:3001`. Wait until the assistant header says **Agent
connected**, then submit a design prompt. The services use these defaults:

| Service       | Address                     |
| ------------- | --------------------------- |
| Next.js app   | `http://127.0.0.1:3001`     |
| Designer MCP  | `http://127.0.0.1:7631/mcp` |
| Legacy bridge | `http://127.0.0.1:7631`     |
| PartyKit      | `http://127.0.0.1:1999`     |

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

Every deployment runs `xmcp build`, verifies the generated 37-tool catalog, and
then builds Next.js. On Vercel, `withEve()` builds Eve as a Vercel service.
Outside Vercel, the same command also runs `eve build` before `next build` so
`next start` can proxy to the local production runtime.

Configure these variables on the `apps/agent` deployment before using chat and
authentication:

```text
AI_GATEWAY_API_KEY=<Vercel AI Gateway API key>
AI_GATEWAY_MODEL=moonshotai/kimi-k3
DATABASE_URL=<Postgres connection URL>
DATABASE_DIRECT_URL=<same Postgres database using a direct session connection>
BETTER_AUTH_SECRET=<high-entropy Better Auth secret>
GOOGLE_CLIENT_ID=<Google OAuth client ID>
GOOGLE_CLIENT_SECRET=<Google OAuth client secret>
RESEND_API_KEY=<Resend API key>
AUTH_EMAIL_FROM=Sarvakrit Designer <auth@example.com>
BLOB_READ_WRITE_TOKEN=<Vercel Blob token>
CRON_SECRET=<asset cleanup bearer secret>
```

Cloud document storage uses private R2 buckets and server-only credentials:

```text
DOCUMENT_STORAGE_MODE=indexeddb|dual|r2
ASSET_STORAGE_MODE=vercel|dual|r2
R2_ACCOUNT_ID=<Cloudflare account ID>
R2_ACCESS_KEY_ID=<R2 S3 access key>
R2_SECRET_ACCESS_KEY=<R2 S3 secret>
R2_BUCKET_NAME=designer-storage-production
R2_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
```

Use `designer-storage-preview` for preview deployments. R2 credentials must
never use a `NEXT_PUBLIC_` name. During rollout, `dual` keeps the legacy copy
available while R2 is verified; after cutover, `r2` makes Postgres and R2
authoritative. The daily authenticated cleanup cron expires uncommitted
uploads, compacts document history, and permanently removes documents after
30 days in trash.

Use separate Gateway keys and budgets for preview and production. Vercel
deployments can alternatively use Vercel OIDC when `AI_GATEWAY_API_KEY` is not
set; local development and the smoke command require the API key. Do not expose
the key through a `NEXT_PUBLIC_` variable.

Optional integrations are enabled by adding their API key:

```text
TAVILY_API_KEY=<web search/extract tools>
PEXELS_API_KEY=<stock image search/import tools>
RECRAFT_API_KEY=<vector artwork generation tool>
```

`BETTER_AUTH_URL`, `DESIGNER_MCP_URL`, `DESIGNER_ALLOWED_ORIGINS`, and
`NEXT_PUBLIC_AGENT_MCP_BRIDGE_URL` remain supported as advanced overrides. Set
`NEXT_PUBLIC_AGENT_BRIDGE_TRANSPORT=partykit` to use the room-scoped realtime
bridge; `postgres` remains the rollback default during migration. PartyKit uses
`NEXT_PUBLIC_PARTYKIT_HOST`, `PARTYKIT_HOST`, and the server-only
`PARTYKIT_BRIDGE_SECRET`.

`DATABASE_URL` may use the normal pooled application endpoint.
`DATABASE_DIRECT_URL` is needed only while the legacy Postgres bridge remains
available for rollback. MCP rate limiting continues to use `DATABASE_URL`.

Bridge housekeeping is coordinated through Postgres and runs at most once per
15 minutes during normal MCP or editor activity; it does not require Vercel
Cron.

Deploy from the repository root:

```bash
vercel deploy --prod
```

Follow the PartyKit preview, cutover, soak, and rollback procedure in
[apps/agent/PARTYKIT_MIGRATION.md](apps/agent/PARTYKIT_MIGRATION.md).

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

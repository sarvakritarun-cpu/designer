# PartyKit bridge production rollout

## 1. Configure Cloudflare

Authenticate Wrangler, generate a random service secret containing at least 32
bytes, and add the same value to the Worker and Vercel:

```sh
cd apps/realtime
wrangler login
wrangler secret put pkvar-PARTYKIT_BRIDGE_SECRET
```

PartyKit exposes application variables to rooms by removing the `pkvar-`
prefix. The allowed origins are configured in `wrangler.jsonc`.

Deploy the PartyKit runtime to the owned Cloudflare account:

```sh
bun run deploy
```

The deployment currently uses
`designer-realtime.sarvakrit-arun.workers.dev`. To attach
`realtime.sarvakrit.com`, first add `sarvakrit.com` as a Cloudflare DNS zone,
point the registrar nameservers at Cloudflare, and replace `workers_dev` in
`wrangler.jsonc` with a custom-domain route.

## 2. Configure Vercel

Set these variables on preview first:

```text
NEXT_PUBLIC_AGENT_BRIDGE_TRANSPORT=partykit
NEXT_PUBLIC_PARTYKIT_HOST=designer-realtime.sarvakrit-arun.workers.dev
PARTYKIT_HOST=designer-realtime.sarvakrit-arun.workers.dev
PARTYKIT_BRIDGE_SECRET=<same PartyKit secret>
```

Keep `DATABASE_URL`, `DATABASE_DIRECT_URL`, and the legacy bridge routes during
the rollback window. The MCP rate limiter continues to require `DATABASE_URL`.

## 3. Verify preview

Run:

```sh
bun --filter designer-realtime test
bun --filter designer-realtime typecheck
bun --filter agent test
bun --filter agent typecheck
bun --filter agent mcp:smoke
```

Open the preview editor, copy its MCP URL from the account menu, and configure
an external MCP client with that exact query-bearing URL. Verify read, create,
mutation, render, export, undo, browser refresh, connection replacement, and
two-room isolation.

Run the 100-room/four-request acceptance gate against preview:

```sh
LOAD_TEST_PARTYKIT_HOST=<preview host> \
LOAD_TEST_DESIGNER_ORIGIN=<preview Designer origin> \
PARTYKIT_BRIDGE_SECRET=<preview secret> \
bun --filter designer-realtime load:test
```

The command fails if it observes cross-room delivery, duplicate delivery,
non-empty pending maps, bridge p95 of one second or more, timeouts of 0.5% or
more, or an overall error rate of 1% or more.

## 4. Cut over and roll back

Soak preview for 24 hours, then set the same variables on production and redeploy.
Monitor `bridge.room.*`, `bridge.request.*`, and `mcp.tool.*` structured events.

Rollback by setting `NEXT_PUBLIC_AGENT_BRIDGE_TRANSPORT=postgres` and
redeploying. Query-bearing MCP URLs remain valid because the legacy route ignores
the `room` parameter.

After seven healthy production days, remove the legacy `/agent-bridge/*` routes,
Postgres bridge coordinator, old Worker rollback target, and direct database
connection. Drop bridge session/request tables only in a later reviewed
migration; retain `agent_mcp_rate_limit`.

# xMCP Production Cutover

## 1. Prepare the databases

1. Configure a separate preview Postgres database.
2. Set `DATABASE_URL` to its ordinary application connection.
3. Set `DATABASE_DIRECT_URL` to the same database through a direct connection
   that supports session-level `LISTEN/NOTIFY`. On Vercel Postgres,
   `DATABASE_URL_UNPOOLED` is accepted automatically when the explicit variable
   is unset.
4. Apply the additive migration:

   ```sh
   bun --filter agent db:migrate
   ```

5. Run the live coordinator suite against the migrated preview database:

   ```sh
   bun --filter agent test:bridge:postgres
   ```

Repeat the migration against production before deploying production code. The
new tables are unused by the Worker and do not require a maintenance window.

## 2. Validate preview

1. Configure all required auth, database, blob, cron, and AI environment
   variables on the Vercel preview project.
2. Run `bun --filter agent mcp:smoke` and `bun --filter agent build` in CI.
3. Deploy preview and verify `/health`, `/mcp`, and every `/agent-bridge/*`
   route.
4. Run editor read, mutation, undo, render, export, reconnect, and session
   replacement scenarios against preview.
5. Compare the normalized 37-tool catalog with the current Worker catalog.

## 3. Cut over

1. Deploy the browser bridge while the Worker remains available.
2. Point `DESIGNER_MCP_URL` at `https://designer.sarvakrit.com/mcp`.
3. Leave `NEXT_PUBLIC_AGENT_MCP_BRIDGE_URL` unset for the same-origin Vercel
   bridge, or set it explicitly for a controlled preview.
4. Confirm `designer.sarvakrit.com` routes to the existing Vercel project.
5. Soak internally for 24 hours, then publicly for 48 hours.

Release gates:

- MCP error rate below 1%.
- Unexplained bridge timeouts below 0.5%.
- `ping` p95 below 500 ms.
- Bridge dispatch p95 below one second.
- Zero duplicate mutations in reconnect testing.

## 4. Roll back

1. Restore `DESIGNER_MCP_URL` and `NEXT_PUBLIC_AGENT_MCP_BRIDGE_URL` to the
   Worker endpoints.
2. Route the custom MCP domain back to the Worker.
3. Leave the additive Postgres tables in place.

Keep `worker.ts`, Wrangler configuration, Durable Object bindings, Cloudflare
dependencies, and Worker URLs deployable for seven days after cutover. Remove
them only after the soak gates remain healthy for the full rollback window.

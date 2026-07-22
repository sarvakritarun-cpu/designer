import { spawnSync } from "node:child_process"
import "./sync-assets.mjs"

function run(command, args) {
  const result = spawnSync(command, args, {
    shell: process.platform === "win32",
    stdio: "inherit",
  })

  if (result.error) {
    throw result.error
  }

  if (result.status !== 0) {
    process.exit(result.status ?? 1)
  }
}

// withEve() generates and builds the Eve service through Vercel Build Output.
// A standalone Eve build is only needed for `next start` outside Vercel.
if (!process.env.VERCEL) {
  run("eve", ["build", "--skip-sandbox-prewarm"])
}

run("xmcp", ["build"])
run("node", ["scripts/patch-xmcp-adapter.mjs"])
run("node", ["scripts/verify-xmcp-tools.mjs"])
run("bun", ["scripts/verify-xmcp-smoke.mjs"])
run("next", ["build", "--webpack"])

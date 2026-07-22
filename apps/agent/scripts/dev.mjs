import { spawn, spawnSync } from "node:child_process"

import { patchXmcpAdapter } from "./patch-xmcp-adapter.mjs"

const sync = spawnSync("node", ["scripts/sync-assets.mjs"], {
  stdio: "inherit",
})
if (sync.status !== 0) process.exit(sync.status ?? 1)

const xmcpBuild = spawnSync("xmcp", ["build"], { stdio: "inherit" })
if (xmcpBuild.status !== 0) process.exit(xmcpBuild.status ?? 1)
await patchXmcpAdapter()

let patching = false
const patchInterval = setInterval(async () => {
  if (patching) return
  patching = true
  try {
    await patchXmcpAdapter()
  } catch {
    // xMCP may be replacing the generated file while its watch build runs.
  } finally {
    patching = false
  }
}, 250)

const children = [
  spawn("xmcp", ["dev"], { env: process.env, stdio: "inherit" }),
  spawn("next", ["dev", "--webpack", "-H", "127.0.0.1", "-p", "3001"], {
    env: process.env,
    stdio: "inherit",
  }),
]

let stopping = false
function stop(signal) {
  if (stopping) return
  stopping = true
  clearInterval(patchInterval)
  for (const child of children) {
    if (!child.killed) child.kill(signal)
  }
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => stop(signal))
}
for (const child of children) {
  child.on("error", (error) => {
    console.error(error)
    process.exitCode = 1
    stop("SIGTERM")
  })
  child.on("exit", (code, signal) => {
    if (!stopping) {
      process.exitCode = code ?? (signal ? 1 : 0)
      stop("SIGTERM")
    }
  })
}

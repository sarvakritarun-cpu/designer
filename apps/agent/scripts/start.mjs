import { spawn } from "node:child_process"

const host = process.env.DESIGNER_AGENT_HOST ?? "127.0.0.1"
const nextPort = process.env.PORT ?? "3001"
const evePort = process.env.EVE_NEXT_PRODUCTION_PORT ?? "4274"

const processes = [
  spawn("eve", ["start", "--host", "127.0.0.1", "--port", evePort], {
    env: process.env,
    stdio: "inherit",
  }),
  spawn("next", ["start", "-H", host, "-p", nextPort], {
    env: process.env,
    stdio: "inherit",
  }),
]

let stopping = false

function stop(signal) {
  if (stopping) return
  stopping = true

  for (const child of processes) {
    if (!child.killed) child.kill(signal)
  }
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => stop(signal))
}

for (const child of processes) {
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

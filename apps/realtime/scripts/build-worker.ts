import { spawn } from "node:child_process"
import { mkdir, readFile, rm, writeFile } from "node:fs/promises"
import path from "node:path"

const outputDirectory = path.resolve(".partykit/wrangler-build")
const partyKitOutputDirectory = ".partykit/wrangler-build"
const outputFile = path.join(outputDirectory, "server.js")
const port = 20_000 + Math.floor(Math.random() * 20_000)

await rm(outputDirectory, { force: true, recursive: true })
await mkdir(outputDirectory, { recursive: true })

const child = spawn(
  "bunx",
  [
    "partykit",
    "dev",
    "--unstable_outdir",
    partyKitOutputDirectory,
    "--port",
    String(port),
    "--no-hotkeys",
  ],
  {
    env: process.env,
    stdio: ["ignore", "pipe", "pipe"],
  }
)

let diagnostics = ""
const collect = (chunk: Buffer) => {
  diagnostics = `${diagnostics}${chunk.toString()}`.slice(-8_000)
}
child.stdout.on("data", collect)
child.stderr.on("data", collect)

const deadline = Date.now() + 30_000
let source: string | null = null
while (Date.now() < deadline) {
  try {
    const candidate = await readFile(outputFile, "utf8")
    if (
      candidate.includes("export {") &&
      candidate.includes("PartyKitDurable")
    ) {
      source = candidate
      break
    }
  } catch {
    // The first PartyKit build has not completed yet.
  }
  await new Promise((resolve) => setTimeout(resolve, 100))
}

child.kill("SIGTERM")
await new Promise<void>((resolve) => {
  if (child.exitCode !== null) {
    resolve()
    return
  }
  child.once("exit", () => resolve())
  setTimeout(() => {
    child.kill("SIGKILL")
    resolve()
  }, 2_000).unref()
})

if (!source) {
  throw new Error(`PartyKit Worker build timed out.\n${diagnostics}`)
}

const replacements = [
  [
    'import StaticAssetManifest from "__STATIC_ASSETS_MANIFEST__";',
    "var StaticAssetManifest = { assets: {}, assetInfo: {} };",
  ],
  ['"partykit-exposed-node-buffer"', '"node:buffer"'],
  ['"partykit-exposed-node-events"', '"node:events"'],
] as const

for (const [from, to] of replacements) {
  if (!source.includes(from)) {
    throw new Error(`PartyKit generated bundle is missing: ${from}`)
  }
  source = source.replaceAll(from, to)
}

source = source.replace(
  /\n\/\/# sourceMappingURL=data:application\/json;base64,[^\n]+$/s,
  ""
)
await writeFile(outputFile, source)
console.info(`Built ${path.relative(process.cwd(), outputFile)}`)

import { readdir, readFile } from "node:fs/promises"
import { resolve } from "node:path"

const EXPECTED_TOOL_COUNT = 37
const root = resolve(import.meta.dirname, "..")
const toolsDirectory = resolve(root, "mcp-tools")
const generatedToolsPath = resolve(root, ".xmcp/tools.js")

const sourceFiles = (await readdir(toolsDirectory))
  .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
  .sort()
const generatedTools = await readFile(generatedToolsPath, "utf8")
const generatedPaths = [
  ...generatedTools.matchAll(/path:\s*["']mcp-tools\/([^"']+\.ts)["']/g),
]
  .map((match) => match[1])
  .sort()

if (sourceFiles.length !== EXPECTED_TOOL_COUNT) {
  throw new Error(
    `Expected ${EXPECTED_TOOL_COUNT} xMCP tool files, found ${sourceFiles.length}.`
  )
}

if (generatedPaths.some((path) => path.endsWith(".test.ts"))) {
  throw new Error("xMCP generated a registration for a test file.")
}

if (JSON.stringify(generatedPaths) !== JSON.stringify(sourceFiles)) {
  throw new Error(
    `Generated xMCP catalog differs from source tools.\nSource: ${sourceFiles.join(", ")}\nGenerated: ${generatedPaths.join(", ")}`
  )
}

console.log(`Verified ${EXPECTED_TOOL_COUNT} generated xMCP tools.`)

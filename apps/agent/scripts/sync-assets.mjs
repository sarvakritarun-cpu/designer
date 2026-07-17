import { chmodSync, copyFileSync, mkdirSync } from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"
import { fileURLToPath } from "node:url"

const require = createRequire(import.meta.url)
const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(scriptDir, "..")
const publicDir = path.join(rootDir, "public")

const OPEN_PENCIL_FONT_FILES = [
  "Inter-Regular.ttf",
  "Inter-Medium.ttf",
  "Inter-SemiBold.ttf",
  "Inter-Bold.ttf",
  "Inter-ExtraBold.ttf",
  "NotoNaskhArabic-Regular.ttf",
]

function resolveCoreAsset(fileName) {
  const coreEntry = require.resolve("@open-pencil/core")
  return path.resolve(path.dirname(coreEntry), "../assets", fileName)
}

function copyPublicAsset(source, destination) {
  copyFileSync(source, destination)
  chmodSync(destination, 0o644)
}

mkdirSync(publicDir, { recursive: true })

copyPublicAsset(
  require.resolve("canvaskit-wasm/bin/canvaskit.wasm"),
  path.join(publicDir, "canvaskit.wasm")
)

for (const fileName of OPEN_PENCIL_FONT_FILES) {
  copyPublicAsset(resolveCoreAsset(fileName), path.join(publicDir, fileName))
}

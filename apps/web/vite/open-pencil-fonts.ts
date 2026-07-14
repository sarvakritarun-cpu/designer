import { createReadStream, readFileSync } from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"

import type { Connect, Plugin } from "vite"

const require = createRequire(import.meta.url)

const OPEN_PENCIL_FONT_FILES = [
  "Inter-Regular.ttf",
  "Inter-Medium.ttf",
  "Inter-SemiBold.ttf",
  "Inter-Bold.ttf",
  "Inter-ExtraBold.ttf",
  "NotoNaskhArabic-Regular.ttf",
] as const

function resolveCoreAsset(fileName: string) {
  const coreEntry = require.resolve("@open-pencil/core")
  return path.resolve(path.dirname(coreEntry), "../assets", fileName)
}

function serveFonts(): Connect.NextHandleFunction {
  return (request, response, next) => {
    const pathname = request.url?.split("?")[0] ?? ""
    const fileName = pathname.startsWith("/") ? pathname.slice(1) : pathname
    if (!(OPEN_PENCIL_FONT_FILES as readonly string[]).includes(fileName)) {
      next()
      return
    }

    response.setHeader("Content-Type", "font/ttf")
    response.setHeader("Cache-Control", "no-cache")
    createReadStream(resolveCoreAsset(fileName))
      .on("error", next)
      .pipe(response)
  }
}

export function openPencilFontsPlugin(): Plugin {
  return {
    name: "designer-open-pencil-fonts",
    buildStart() {
      for (const fileName of OPEN_PENCIL_FONT_FILES) {
        resolveCoreAsset(fileName)
      }
    },
    generateBundle() {
      for (const fileName of OPEN_PENCIL_FONT_FILES) {
        this.emitFile({
          type: "asset",
          fileName,
          source: readFileSync(resolveCoreAsset(fileName)),
        })
      }
    },
    configureServer(server) {
      server.middlewares.use(serveFonts())
    },
    configurePreviewServer(server) {
      server.middlewares.use(serveFonts())
    },
  }
}

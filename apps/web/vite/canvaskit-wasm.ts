import { createReadStream, readFileSync } from "node:fs"
import { createRequire } from "node:module"

import type { Connect, Plugin } from "vite"

const require = createRequire(import.meta.url)

function resolveCanvasKitWasm() {
  return require.resolve("canvaskit-wasm/bin/canvaskit.wasm")
}

function serveWasm(): Connect.NextHandleFunction {
  return (request, response, next) => {
    const pathname = request.url?.split("?")[0] ?? ""
    if (pathname !== "/canvaskit.wasm") {
      next()
      return
    }

    response.setHeader("Content-Type", "application/wasm")
    response.setHeader("Cache-Control", "no-cache")
    createReadStream(resolveCanvasKitWasm()).on("error", next).pipe(response)
  }
}

export function canvasKitWasmPlugin(): Plugin {
  return {
    name: "designer-canvaskit-wasm",
    buildStart() {
      resolveCanvasKitWasm()
    },
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "canvaskit.wasm",
        source: readFileSync(resolveCanvasKitWasm()),
      })
    },
    configureServer(server) {
      server.middlewares.use(serveWasm())
    },
    configurePreviewServer(server) {
      server.middlewares.use(serveWasm())
    },
  }
}

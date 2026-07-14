import type { Plugin } from "vite"

const WORKER_URL_REPLACEMENTS = [
  ["./export-worker.ts", "./export-worker.js"],
  ["../../../kiwi/fig/parse/worker.ts", "../../../kiwi/fig/parse/worker.js"],
] as const

export function openPencilWorkersPlugin(): Plugin {
  return {
    name: "designer-open-pencil-workers",
    enforce: "pre",
    transform(code, id) {
      if (!id.includes("@open-pencil/core/dist/")) return null

      let transformed = code
      for (const [brokenUrl, publishedUrl] of WORKER_URL_REPLACEMENTS) {
        transformed = transformed.replaceAll(brokenUrl, publishedUrl)
      }

      if (transformed === code) return null
      return { code: transformed, map: null }
    },
  }
}

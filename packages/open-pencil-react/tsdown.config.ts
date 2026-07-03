import { defineConfig } from "tsdown"

export default defineConfig({
  entry: {
    index: "./src/index.ts",
    "agent/index": "./src/agent/index.ts",
    "canvas/index": "./src/canvas/index.ts",
    "editor/index": "./src/editor/index.ts",
  },
  platform: "browser",
  format: ["esm"],
  dts: {
    sourcemap: true,
    resolver: "tsc",
  },
  sourcemap: true,
  clean: true,
  outDir: "./dist",
  treeshake: {
    moduleSideEffects: false,
  },
  deps: {
    neverBundle: [
      "react",
      "react-dom",
      "@open-pencil/core",
      /^@open-pencil\/core\//,
      "canvaskit-wasm",
    ],
    onlyBundle: false,
  },
})

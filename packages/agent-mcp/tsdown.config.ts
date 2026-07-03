import { defineConfig } from "tsdown"

export default defineConfig({
  entry: {
    index: "./src/index.ts",
    stdio: "./src/stdio.ts",
    "bridge/protocol": "./src/bridge/protocol.ts",
  },
  platform: "node",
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
})

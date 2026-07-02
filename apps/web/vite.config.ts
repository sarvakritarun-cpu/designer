import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

import { canvasKitWasmPlugin } from "./vite/canvaskit-wasm"

// https://vite.dev/config/
export default defineConfig({
  plugins: [canvasKitWasmPlugin(), react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
})

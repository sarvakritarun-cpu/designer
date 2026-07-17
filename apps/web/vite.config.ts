import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

import { canvasKitWasmPlugin } from "./vite/canvaskit-wasm"
import { openPencilFontsPlugin } from "./vite/open-pencil-fonts"
import { openPencilWorkersPlugin } from "./vite/open-pencil-workers"

const agentOrigin = process.env.DESIGNER_AGENT_ORIGIN ?? "http://127.0.0.1:3001"

const agentProxy = {
  "/api/agent": {
    target: agentOrigin,
    changeOrigin: true,
    rewrite: (requestPath: string) => requestPath.replace(/^\/api\/agent/, ""),
  },
  "/api/assets": {
    target: agentOrigin,
    changeOrigin: true,
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    openPencilWorkersPlugin(),
    canvasKitWasmPlugin(),
    openPencilFontsPlugin(),
    react(),
    tailwindcss(),
  ],
  optimizeDeps: {
    rolldownOptions: {
      plugins: [openPencilWorkersPlugin()],
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    proxy: agentProxy,
  },
  preview: {
    proxy: agentProxy,
  },
})

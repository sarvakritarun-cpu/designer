import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

import { canvasKitWasmPlugin } from "./vite/canvaskit-wasm"
import { openPencilFontsPlugin } from "./vite/open-pencil-fonts"
import { openPencilWorkersPlugin } from "./vite/open-pencil-workers"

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
})

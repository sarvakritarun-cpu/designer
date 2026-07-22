import { configDefaults, defineConfig } from "vitest/config"
import { fileURLToPath } from "node:url"

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "@agent": fileURLToPath(new URL("./agent", import.meta.url)),
    },
  },
  test: {
    exclude: [...configDefaults.exclude, "**/.eve/**", "**/.next/**"],
  },
})

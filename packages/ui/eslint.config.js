import js from "@eslint/js"
import globals from "globals"
import reactHooks from "eslint-plugin-react-hooks"
import reactRefresh from "eslint-plugin-react-refresh"
import tseslint from "typescript-eslint"
import { defineConfig, globalIgnores } from "eslint/config"

export default defineConfig([
  // src/{components,hooks,icons,lib} are vendored and linted in SERP Lens (UPSTREAM.md)
  globalIgnores([
    "dist",
    "src/components",
    "src/hooks",
    "src/icons",
    "src/lib/animation.ts",
    "src/lib/cn.ts",
    "src/lib/version.ts",
  ]),
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
  },
])

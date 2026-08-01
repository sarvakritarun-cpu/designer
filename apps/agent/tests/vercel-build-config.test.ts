import { readFileSync } from "node:fs"

import { describe, expect, it } from "vitest"

describe("Vercel agent build configuration", () => {
  it("compiles Tailwind utilities from the consolidated app", () => {
    const packageJson = JSON.parse(
      readFileSync(new URL("../package.json", import.meta.url), "utf8")
    ) as { devDependencies?: Record<string, string> }
    const postcssConfig = readFileSync(
      new URL("../postcss.config.mjs", import.meta.url),
      "utf8"
    )
    const globalStyles = readFileSync(
      new URL("../../../packages/ui/src/styles/globals.css", import.meta.url),
      "utf8"
    )

    expect(packageJson.devDependencies).toHaveProperty("@tailwindcss/postcss")
    expect(postcssConfig).toContain('"@tailwindcss/postcss": {}')
    expect(globalStyles).toContain('@source "../../../../apps/**/*.{ts,tsx}";')
  })

  it("always regenerates Eve's Vercel service output", () => {
    const turboConfig = JSON.parse(
      readFileSync(new URL("../turbo.json", import.meta.url), "utf8")
    ) as {
      extends?: string[]
      tasks?: { build?: { cache?: boolean } }
    }

    expect(turboConfig.extends).toEqual(["//"])
    expect(turboConfig.tasks?.build?.cache).toBe(false)
  })

  it("uses the Vercel-aware build entrypoint", () => {
    const packageJson = JSON.parse(
      readFileSync(new URL("../package.json", import.meta.url), "utf8")
    ) as { scripts?: { build?: string } }
    const buildScript = readFileSync(
      new URL("../scripts/build.mjs", import.meta.url),
      "utf8"
    )

    expect(packageJson.scripts?.build).toBe("node scripts/build.mjs")
    expect(buildScript).toContain("if (!process.env.VERCEL)")
    expect(buildScript).toContain('run("next", ["build", "--webpack"])')
  })

  it("passes native document rollout controls through Turbo", () => {
    const turboConfig = JSON.parse(
      readFileSync(new URL("../../../turbo.json", import.meta.url), "utf8")
    ) as { tasks?: { build?: { env?: string[] } } }

    expect(turboConfig.tasks?.build?.env).toEqual(
      expect.arrayContaining([
        "NATIVE_DOCUMENT_WRITES_ENABLED",
        "NATIVE_DOCUMENT_WRITES_ROLLOUT_PERCENT",
      ])
    )
  })

  it("keeps cron configuration compatible with the Hobby deployment", () => {
    const vercelConfig = JSON.parse(
      readFileSync(new URL("../vercel.json", import.meta.url), "utf8")
    ) as { crons?: Array<{ path: string; schedule: string }> }

    expect(vercelConfig.crons).toEqual([
      { path: "/api/assets/cleanup", schedule: "17 3 * * *" },
    ])
  })
})

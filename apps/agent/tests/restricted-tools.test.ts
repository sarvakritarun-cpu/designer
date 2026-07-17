import { existsSync } from "node:fs"
import { describe, expect, it } from "vitest"
import { isDisabledToolSentinel } from "eve/tools"

import bash from "../agent/tools/bash"
import glob from "../agent/tools/glob"
import grep from "../agent/tools/grep"
import readFile from "../agent/tools/read_file"
import todo from "../agent/tools/todo"
import webFetch from "../agent/tools/web_fetch"
import webSearch from "../agent/tools/web_search"
import writeFile from "../agent/tools/write_file"

describe("Designer agent capabilities", () => {
  it("disables non-design framework tools", () => {
    const restrictedTools = [
      bash,
      glob,
      grep,
      readFile,
      todo,
      webFetch,
      webSearch,
      writeFile,
    ]

    expect(restrictedTools.every(isDisabledToolSentinel)).toBe(true)
  })

  it("leaves Eve's framework-owned load_skill capability available", () => {
    expect(
      existsSync(new URL("../agent/tools/load_skill.ts", import.meta.url))
    ).toBe(false)
  })
})

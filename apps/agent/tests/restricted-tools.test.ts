import { describe, expect, it } from "vitest"
import { isDisabledToolSentinel } from "eve/tools"

import bash from "../agent/tools/bash"
import glob from "../agent/tools/glob"
import grep from "../agent/tools/grep"
import loadSkill from "../agent/tools/load_skill"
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
      loadSkill,
      readFile,
      todo,
      webFetch,
      webSearch,
      writeFile,
    ]

    expect(restrictedTools.every(isDisabledToolSentinel)).toBe(true)
  })
})

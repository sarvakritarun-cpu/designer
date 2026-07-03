import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import type { ReactNode } from "react"
import { afterEach, describe, expect, it } from "vitest"

import { createEditor } from "@open-pencil/core/editor"
import type { SceneNode } from "@open-pencil/core/scene-graph"

import { OpenPencilProvider } from "../editor"
import { ExportFormatItem, ExportRoot, ExportSettingItem } from "./Export"
import type { ExportSetting } from "../document"

type ExportNode = SceneNode & { exportSettings?: ExportSetting[] }

afterEach(cleanup)

function wrapper(editor: ReturnType<typeof createEditor>) {
  return function TestWrapper({ children }: { children: ReactNode }) {
    return <OpenPencilProvider editor={editor}>{children}</OpenPencilProvider>
  }
}

function exportSettings(node: SceneNode | undefined) {
  return (node as ExportNode | undefined)?.exportSettings ?? []
}

describe("export primitives", () => {
  it("exposes root and scoped setting actions", () => {
    const editor = createEditor()
    const id = editor.createShape("RECTANGLE", 0, 0, 100, 80)
    editor.select([id])
    const Wrapper = wrapper(editor)

    render(
      <Wrapper>
        <ExportRoot>
          {({ addSetting, activeSettings }) => (
            <>
              <button onClick={addSetting} type="button">
                add
              </button>
              {activeSettings[0] && (
                <ExportSettingItem index={0}>
                  {({ actions }) => (
                    <button
                      onClick={() => actions.updateScale(3)}
                      type="button"
                    >
                      scale
                    </button>
                  )}
                </ExportSettingItem>
              )}
            </>
          )}
        </ExportRoot>
      </Wrapper>
    )

    fireEvent.click(screen.getByRole("button", { name: "add" }))
    fireEvent.click(screen.getByRole("button", { name: "scale" }))

    expect(exportSettings(editor.getNode(id))[0]).toEqual({
      format: "png",
      scale: 3,
    })
  })

  it("reports format support and updates format", () => {
    const editor = createEditor()
    const id = editor.createShape("RECTANGLE", 0, 0, 100, 80)
    editor.select([id])
    const Wrapper = wrapper(editor)

    render(
      <Wrapper>
        <ExportRoot>
          {({ addSetting, activeSettings }) => (
            <>
              <button onClick={addSetting} type="button">
                add
              </button>
              {activeSettings[0] && (
                <ExportFormatItem format="svg" index={0}>
                  {({ actions, supportsScale }) => (
                    <button onClick={actions.select} type="button">
                      svg {supportsScale ? "scale" : "fixed"}
                    </button>
                  )}
                </ExportFormatItem>
              )}
            </>
          )}
        </ExportRoot>
      </Wrapper>
    )

    fireEvent.click(screen.getByRole("button", { name: "add" }))
    fireEvent.click(screen.getByRole("button", { name: /svg/ }))

    expect(exportSettings(editor.getNode(id))[0]?.format).toBe("svg")
  })
})

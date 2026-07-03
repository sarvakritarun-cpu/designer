import { fireEvent, render, screen } from "@testing-library/react"
import type { ReactNode } from "react"
import { describe, expect, it } from "vitest"

import { createEditor } from "@open-pencil/core/editor"

import { OpenPencilProvider } from "../editor"
import {
  ColorVariableBindingRoot,
  NumberVariableBindingRoot,
} from "./VariableBinding"
import { VariableValueCell, VariablesRoot } from "./Variables"

function wrapper(editor: ReturnType<typeof createEditor>) {
  return function TestWrapper({ children }: { children: ReactNode }) {
    return <OpenPencilProvider editor={editor}>{children}</OpenPencilProvider>
  }
}

describe("Phase 9 variable primitives", () => {
  it("edits variable values through VariablesRoot cells", () => {
    const editor = createEditor()
    const Wrapper = wrapper(editor)

    render(
      <Wrapper>
        <VariablesRoot>
          {({ actions, activeModes, rows }) => (
            <>
              <button onClick={actions.addCollection} type="button">
                collection
              </button>
              <button
                onClick={() => actions.addVariable("FLOAT")}
                type="button"
              >
                number
              </button>
              {rows[0] && activeModes[0] && (
                <VariableValueCell
                  modeId={activeModes[0].modeId}
                  variableId={rows[0].id}
                >
                  {({ actions: cellActions }) => (
                    <button
                      onClick={() => cellActions.updateFromRaw("24")}
                      type="button"
                    >
                      update
                    </button>
                  )}
                </VariableValueCell>
              )}
            </>
          )}
        </VariablesRoot>
      </Wrapper>
    )

    fireEvent.click(screen.getByRole("button", { name: "collection" }))
    fireEvent.click(screen.getByRole("button", { name: "number" }))
    fireEvent.click(screen.getByRole("button", { name: "update" }))

    const variable = editor.getVariablesByType("FLOAT")[0]
    const modeId = editor.getCollection(variable.collectionId)?.defaultModeId
    expect(variable.valuesByMode[modeId ?? ""]).toBe(24)
  })

  it("creates and binds color variables for selected fills", () => {
    const editor = createEditor()
    const nodeId = editor.createShape("RECTANGLE", 0, 0, 100, 80)
    editor.select([nodeId])
    const Wrapper = wrapper(editor)

    render(
      <Wrapper>
        <ColorVariableBindingRoot path="fills/0/color">
          {({ createAndBindColor }) => (
            <button
              onClick={() =>
                createAndBindColor("Brand", { a: 1, b: 0, g: 0, r: 1 })
              }
              type="button"
            >
              bind color
            </button>
          )}
        </ColorVariableBindingRoot>
      </Wrapper>
    )

    fireEvent.click(screen.getByRole("button", { name: "bind color" }))

    const node = editor.getNode(nodeId)
    const variableId = node?.boundVariables["fills/0/color"]
    expect(variableId).toBeTruthy()
    expect(editor.getVariable(variableId ?? "")?.collectionId).toBe(
      editor.getCollections().find((collection) => collection.name === "Colors")
        ?.id
    )
  })

  it("creates and unbinds number variables for selected width", () => {
    const editor = createEditor()
    const nodeId = editor.createShape("RECTANGLE", 0, 0, 100, 80)
    editor.select([nodeId])
    const Wrapper = wrapper(editor)

    render(
      <Wrapper>
        <NumberVariableBindingRoot path="width">
          {({ actions, createAndBindNumber }) => (
            <>
              <button
                onClick={() => createAndBindNumber("Width", 120)}
                type="button"
              >
                bind number
              </button>
              <button onClick={actions.unbind} type="button">
                unbind
              </button>
            </>
          )}
        </NumberVariableBindingRoot>
      </Wrapper>
    )

    fireEvent.click(screen.getByRole("button", { name: "bind number" }))
    expect(editor.getNode(nodeId)?.boundVariables.width).toBeTruthy()

    fireEvent.click(screen.getByRole("button", { name: "unbind" }))
    expect(editor.getNode(nodeId)?.boundVariables.width).toBeUndefined()
  })
})

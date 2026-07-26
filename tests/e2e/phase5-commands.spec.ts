import { expect, test, type Page } from "@playwright/test"
import type { Editor } from "@open-pencil/core/editor"

declare global {
  interface Window {
    openPencilReactPhase1?: {
      editor: Editor
    }
  }
}

async function waitForEditor(page: Page) {
  await page.goto("/design?test")
  await expect(page.getByTestId("open-pencil-canvas")).toHaveAttribute(
    "data-ready",
    "true"
  )
  await page.waitForFunction(() =>
    Boolean(window.openPencilReactPhase1?.editor)
  )
}

async function resetScene(page: Page) {
  await page.evaluate(() => {
    const editor = window.openPencilReactPhase1?.editor
    if (!editor) {
      throw new Error("OpenPencil React test editor is not available")
    }

    editor.commitTextEdit()
    const pageNode = editor.graph.getNode(editor.state.currentPageId)
    if (!pageNode) {
      throw new Error("Current page is missing")
    }

    for (const id of [...pageNode.childIds].reverse()) {
      editor.graph.deleteNode(id)
    }

    editor.clearSelection()
    editor.setTool("SELECT")
    editor.state.panX = 320
    editor.state.panY = 80
    editor.state.zoom = 1
    editor.requestRender()
  })
}

async function createSelectedRectangle(page: Page) {
  return page.evaluate(() => {
    const editor = window.openPencilReactPhase1?.editor
    if (!editor) {
      throw new Error("OpenPencil React test editor is not available")
    }

    const id = editor.createShape("RECTANGLE", 100, 100, 80, 60)
    editor.select([id])
    editor.requestRender()
    return id
  })
}

async function snapshot(page: Page) {
  return page.evaluate(() => {
    const editor = window.openPencilReactPhase1?.editor
    if (!editor) {
      throw new Error("OpenPencil React test editor is not available")
    }
    const pageNode = editor.graph.getNode(editor.state.currentPageId)

    return {
      childCount: pageNode?.childIds.length ?? 0,
      selectedCount: editor.state.selectedIds.size,
      zoom: editor.state.zoom,
    }
  })
}

test.describe("React adapter Phase 5 commands and shortcuts", () => {
  test.beforeEach(async ({ page }) => {
    await waitForEditor(page)
    await resetScene(page)
  })

  test("command shortcuts duplicate, delete, undo, and redo selected nodes", async ({
    page,
    browserName,
  }) => {
    await createSelectedRectangle(page)
    await page.getByTestId("open-pencil-canvas").focus()
    const mod = browserName === "webkit" ? "Meta" : "Control"

    await page.keyboard.press(`${mod}+D`)
    await expect.poll(async () => (await snapshot(page)).childCount).toBe(2)

    await page.keyboard.press(`${mod}+A`)
    await expect.poll(async () => (await snapshot(page)).selectedCount).toBe(2)

    await page.keyboard.press("Delete")
    await expect.poll(async () => (await snapshot(page)).childCount).toBe(0)

    await page.keyboard.press(`${mod}+Z`)
    await expect.poll(async () => (await snapshot(page)).childCount).toBe(2)

    await page.keyboard.press(`${mod}+Shift+Z`)
    await expect.poll(async () => (await snapshot(page)).childCount).toBe(0)
  })

  test("select all and zoom commands are available from keyboard", async ({
    page,
    browserName,
  }) => {
    await createSelectedRectangle(page)
    await page.getByTestId("open-pencil-canvas").focus()
    await page.evaluate(() => {
      window.openPencilReactPhase1?.editor.clearSelection()
      window.openPencilReactPhase1?.editor.zoomToLevel(2)
    })
    const mod = browserName === "webkit" ? "Meta" : "Control"

    await page.keyboard.press(`${mod}+A`)
    await expect.poll(async () => (await snapshot(page)).selectedCount).toBe(1)

    await page.keyboard.press(`${mod}+Digit0`)
    await expect.poll(async () => (await snapshot(page)).zoom).toBe(1)
  })

  test("shortcuts do not run while text editing is active", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Text" }).click()
    await page.mouse.click(200, 200)
    await expect(page.locator("textarea[aria-hidden='true']")).toBeFocused()
    await page.keyboard.type("A")
    await page.keyboard.press("Backspace")

    await expect
      .poll(() =>
        page.evaluate(() => {
          const editor = window.openPencilReactPhase1?.editor
          const selectedId = editor ? [...editor.state.selectedIds][0] : null
          return selectedId ? editor?.graph.getNode(selectedId)?.text : null
        })
      )
      .toBe("")
  })
})

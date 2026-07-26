import { expect, test, type Page } from "@playwright/test"
import type { Editor, Tool } from "@open-pencil/core/editor"
import type { Fill, NodeType } from "@open-pencil/core/scene-graph"

declare global {
  interface Window {
    openPencilReactPhase1?: {
      editor: Editor
    }
  }
}

const TINY_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII="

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
    if (editor.state.penState) {
      editor.penCancel()
    }

    const pageNode = editor.graph.getNode(editor.state.currentPageId)
    if (!pageNode) {
      throw new Error("Current page is missing")
    }

    for (const id of [...pageNode.childIds].reverse()) {
      editor.graph.deleteNode(id)
    }

    editor.clearSelection()
    editor.setHoveredNode(null)
    editor.setMarquee(null)
    editor.setTool("SELECT")
    editor.state.panX = 320
    editor.state.panY = 80
    editor.state.zoom = 1
    editor.requestRender()
  })
}

async function pagePointForCanvasPoint(page: Page, x: number, y: number) {
  const canvas = page.getByTestId("open-pencil-canvas")
  const box = await canvas.boundingBox()
  if (!box) {
    throw new Error("Canvas bounds are unavailable")
  }

  const point = await page.evaluate(
    ({ x: canvasX, y: canvasY }) => {
      const editor = window.openPencilReactPhase1?.editor
      if (!editor) {
        throw new Error("OpenPencil React test editor is not available")
      }

      return {
        x: canvasX * editor.state.zoom + editor.state.panX,
        y: canvasY * editor.state.zoom + editor.state.panY,
      }
    },
    { x, y }
  )

  return { x: box.x + point.x, y: box.y + point.y }
}

async function clickCanvasPoint(page: Page, x: number, y: number) {
  const point = await pagePointForCanvasPoint(page, x, y)
  await page.mouse.click(point.x, point.y)
}

async function selectTool(page: Page, label: string) {
  await page.getByRole("button", { name: label }).click()
}

async function editorSnapshot(page: Page) {
  return page.evaluate(() => {
    const editor = window.openPencilReactPhase1?.editor
    if (!editor) {
      throw new Error("OpenPencil React test editor is not available")
    }

    const pageNode = editor.graph.getNode(editor.state.currentPageId)
    const selectedId = [...editor.state.selectedIds][0] ?? null
    const selected = selectedId ? editor.graph.getNode(selectedId) : null
    const children = (pageNode?.childIds ?? [])
      .map((id) => editor.graph.getNode(id))
      .filter(Boolean)
      .map((node) => ({
        id: node!.id,
        type: node!.type as NodeType,
        text: node!.text,
        x: node!.x,
        y: node!.y,
        width: node!.width,
        height: node!.height,
        fills: node!.fills.map((fill: Fill) => ({
          type: fill.type,
          imageHash: fill.imageHash ?? null,
        })),
      }))

    return {
      activeTool: editor.state.activeTool as Tool,
      childCount: children.length,
      children,
      editingTextId: editor.state.editingTextId,
      selectedId,
      selectedType: selected?.type as NodeType | undefined,
    }
  })
}

async function createRectangle(page: Page) {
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

async function createTextNode(page: Page, text: string) {
  return page.evaluate((value) => {
    const editor = window.openPencilReactPhase1?.editor
    if (!editor) {
      throw new Error("OpenPencil React test editor is not available")
    }

    const id = editor.createShape("TEXT", 100, 100, 160, 50)
    editor.graph.updateNode(id, { text: value })
    editor.select([id])
    editor.requestRender()
    return id
  }, text)
}

async function dispatchClipboardEvent(
  page: Page,
  type: "copy" | "cut" | "paste",
  html?: string
) {
  return page.evaluate(
    async ({ eventType, payloadHtml }) => {
      const canvas = document.querySelector(
        "[data-testid='open-pencil-canvas']"
      )
      if (!canvas) {
        throw new Error("Canvas is not available")
      }

      const data = new DataTransfer()
      if (payloadHtml) {
        data.setData("text/html", payloadHtml)
      }

      const event = new Event(eventType, {
        bubbles: true,
        cancelable: true,
      })
      Object.defineProperty(event, "clipboardData", { value: data })
      canvas.dispatchEvent(event)
      await new Promise((resolve) => setTimeout(resolve, 50))

      return {
        html: data.getData("text/html"),
        plain: data.getData("text/plain"),
      }
    },
    { eventType: type, payloadHtml: html }
  )
}

async function dropImageAtCanvasPoint(page: Page, x: number, y: number) {
  const point = await pagePointForCanvasPoint(page, x, y)
  await page.evaluate(
    ({ base64, clientX, clientY }) => {
      const canvas = document.querySelector(
        "[data-testid='open-pencil-canvas']"
      )
      if (!canvas) {
        throw new Error("Canvas is not available")
      }

      const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))
      const file = new File([bytes], "pixel.png", { type: "image/png" })
      const data = new DataTransfer()
      data.items.add(file)
      const event = new DragEvent("drop", {
        bubbles: true,
        cancelable: true,
        clientX,
        clientY,
        dataTransfer: data,
      })
      canvas.dispatchEvent(event)
    },
    { base64: TINY_PNG_BASE64, clientX: point.x, clientY: point.y }
  )
}

test.describe("React adapter Phase 4 text, clipboard, and drop", () => {
  test.beforeEach(async ({ page }) => {
    await waitForEditor(page)
    await resetScene(page)
  })

  test("text tool supports typing and Escape commit", async ({ page }) => {
    await selectTool(page, "Text")
    await clickCanvasPoint(page, 120, 120)

    await expect(page.locator("textarea[aria-hidden='true']")).toBeFocused()
    await page.keyboard.type("Hello")
    await page.keyboard.press("Escape")

    await expect
      .poll(async () => (await editorSnapshot(page)).children[0]?.text)
      .toBe("Hello")
    expect((await editorSnapshot(page)).editingTextId).toBeNull()
  })

  test("double-clicking existing text starts text editing", async ({
    page,
  }) => {
    const nodeId = await createTextNode(page, "Editable")
    const typographyTrigger = page
      .getByTestId("inspector-typography")
      .locator('[data-slot="accordion-trigger"]')
    await expect(typographyTrigger).toHaveAttribute("aria-expanded", "true")
    await typographyTrigger.click()
    await expect(typographyTrigger).toHaveAttribute("aria-expanded", "false")
    const point = await pagePointForCanvasPoint(page, 110, 115)

    await page.mouse.dblclick(point.x, point.y)

    await expect
      .poll(async () => (await editorSnapshot(page)).editingTextId)
      .toBe(nodeId)
    await expect(typographyTrigger).toHaveAttribute("aria-expanded", "true")
  })

  test("text editing supports Backspace and Enter", async ({ page }) => {
    await selectTool(page, "Text")
    await clickCanvasPoint(page, 120, 120)
    await page.keyboard.type("AB")
    await page.keyboard.press("Backspace")
    await page.keyboard.press("Enter")
    await page.keyboard.type("C")
    await page.keyboard.press("Escape")

    await expect
      .poll(async () => (await editorSnapshot(page)).children[0]?.text)
      .toBe("A\nC")
  })

  test("document copy and paste duplicates selected nodes", async ({
    page,
  }) => {
    await createRectangle(page)
    const copy = await dispatchClipboardEvent(page, "copy")
    expect(copy.html.length).toBeGreaterThan(0)

    await dispatchClipboardEvent(page, "paste", copy.html)

    await expect
      .poll(async () => (await editorSnapshot(page)).childCount)
      .toBe(2)
    expect((await editorSnapshot(page)).selectedType).toBe("RECTANGLE")
  })

  test("document cut removes selected nodes and undo restores them", async ({
    page,
  }) => {
    await createRectangle(page)
    const cut = await dispatchClipboardEvent(page, "cut")
    expect(cut.html.length).toBeGreaterThan(0)

    await expect
      .poll(async () => (await editorSnapshot(page)).childCount)
      .toBe(0)

    await page.evaluate(() => window.openPencilReactPhase1?.editor.undoAction())

    await expect
      .poll(async () => (await editorSnapshot(page)).childCount)
      .toBe(1)
  })

  test("image file drop creates a selected image-filled node", async ({
    page,
  }) => {
    await dropImageAtCanvasPoint(page, 180, 180)

    await expect
      .poll(async () => (await editorSnapshot(page)).children[0]?.fills[0])
      .toMatchObject({ type: "IMAGE" })
    expect((await editorSnapshot(page)).selectedType).toBe("RECTANGLE")
  })
})

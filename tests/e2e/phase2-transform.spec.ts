import { expect, test, type Page } from "@playwright/test"
import type { Editor } from "@open-pencil/core/editor"

declare global {
  interface Window {
    openPencilReactPhase1?: {
      editor: Editor
    }
  }
}

type TransformSceneIds = {
  rect: string
  locked: string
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

async function setupTransformScene(
  page: Page,
  rectHeight = 80
): Promise<TransformSceneIds> {
  return page.evaluate((height) => {
    const editor = window.openPencilReactPhase1?.editor
    if (!editor) {
      throw new Error("OpenPencil React test editor is not available")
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

    const rect = editor.createShape("RECTANGLE", 100, 100, 100, height)
    editor.updateNode(rect, { name: "Resizable" })
    const locked = editor.createShape("RECTANGLE", 260, 100, 100, 80)
    editor.updateNode(locked, { name: "Locked", locked: true })

    editor.requestRender()
    return { rect, locked }
  }, rectHeight)
}

async function selectNode(page: Page, nodeId: string) {
  await page.evaluate((id) => {
    const editor = window.openPencilReactPhase1?.editor
    if (!editor) {
      throw new Error("OpenPencil React test editor is not available")
    }

    editor.select([id])
    editor.requestRender()
  }, nodeId)
}

async function nodeSnapshot(page: Page, nodeId: string) {
  return page.evaluate((id) => {
    const editor = window.openPencilReactPhase1?.editor
    if (!editor) {
      throw new Error("OpenPencil React test editor is not available")
    }

    const node = editor.graph.getNode(id)
    if (!node) {
      throw new Error(`Node ${id} is missing`)
    }

    return {
      x: node.x,
      y: node.y,
      width: node.width,
      height: node.height,
      rotation: node.rotation,
    }
  }, nodeId)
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

async function dragMouse(
  page: Page,
  from: { x: number; y: number },
  to: { x: number; y: number },
  modifiers: string[] = []
) {
  for (const modifier of modifiers) {
    await page.keyboard.down(modifier)
  }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 10 })
  await page.mouse.up()
  for (const modifier of [...modifiers].reverse()) {
    await page.keyboard.up(modifier)
  }
}

test.describe("React adapter Phase 2 transform interactions", () => {
  test.beforeEach(async ({ page }) => {
    await waitForEditor(page)
  })

  test("resize handle commits size changes and undo state", async ({
    page,
  }) => {
    const ids = await setupTransformScene(page)
    await selectNode(page, ids.rect)

    const from = await pagePointForCanvasPoint(page, 200, 180)
    const to = await pagePointForCanvasPoint(page, 250, 210)

    await dragMouse(page, from, to)

    await expect
      .poll(async () => (await nodeSnapshot(page, ids.rect)).width)
      .toBe(150)
    await expect
      .poll(async () => (await nodeSnapshot(page, ids.rect)).height)
      .toBe(110)

    await page.evaluate(() => window.openPencilReactPhase1?.editor.undoAction())

    await expect
      .poll(async () => (await nodeSnapshot(page, ids.rect)).width)
      .toBe(100)
    await expect
      .poll(async () => (await nodeSnapshot(page, ids.rect)).height)
      .toBe(80)
  })

  test("shift-resize preserves the selected node aspect ratio", async ({
    page,
  }) => {
    const ids = await setupTransformScene(page, 50)
    await selectNode(page, ids.rect)

    const from = await pagePointForCanvasPoint(page, 200, 150)
    const to = await pagePointForCanvasPoint(page, 260, 170)

    await dragMouse(page, from, to, ["Shift"])

    const resized = await nodeSnapshot(page, ids.rect)
    expect(resized.width).toBe(160)
    expect(resized.height).toBe(80)
    expect(resized.width / resized.height).toBe(2)
  })

  test("rotation handle commits rotation changes and undo state", async ({
    page,
  }) => {
    const ids = await setupTransformScene(page)
    await selectNode(page, ids.rect)

    const from = await pagePointForCanvasPoint(page, 150, 76)
    const to = await pagePointForCanvasPoint(page, 230, 140)

    await dragMouse(page, from, to)

    await expect
      .poll(async () => (await nodeSnapshot(page, ids.rect)).rotation)
      .toBe(90)

    await page.evaluate(() => window.openPencilReactPhase1?.editor.undoAction())

    await expect
      .poll(async () => (await nodeSnapshot(page, ids.rect)).rotation)
      .toBe(0)
  })

  test("locked selected nodes ignore transform handles", async ({ page }) => {
    const ids = await setupTransformScene(page)
    await selectNode(page, ids.locked)

    const from = await pagePointForCanvasPoint(page, 360, 180)
    const to = await pagePointForCanvasPoint(page, 420, 230)

    await dragMouse(page, from, to)

    const locked = await nodeSnapshot(page, ids.locked)
    expect(locked.width).toBe(100)
    expect(locked.height).toBe(80)
    expect(locked.x).toBe(260)
    expect(locked.y).toBe(100)
  })
})

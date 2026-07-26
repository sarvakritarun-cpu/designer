import { expect, test, type Page } from "@playwright/test"
import type { Editor } from "@open-pencil/core/editor"

declare global {
  interface Window {
    openPencilReactPhase1?: {
      editor: Editor
    }
  }
}

type SceneIds = {
  first: string
  second: string
  overlap: string
  frame: string
  child: string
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

async function setupScene(page: Page): Promise<SceneIds> {
  return page.evaluate(() => {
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

    const first = editor.createShape("RECTANGLE", 100, 100, 110, 90)
    editor.updateNode(first, { name: "First" })
    const second = editor.createShape("RECTANGLE", 270, 100, 110, 90)
    editor.updateNode(second, { name: "Second" })
    const overlap = editor.createShape("RECTANGLE", 145, 125, 130, 100)
    editor.updateNode(overlap, { name: "Overlap" })
    const frame = editor.createShape("FRAME", 460, 115, 210, 150)
    editor.updateNode(frame, { name: "Frame" })
    const child = editor.createShape("RECTANGLE", 35, 40, 80, 60, frame)
    editor.updateNode(child, { name: "Child" })

    editor.requestRender()
    return { first, second, overlap, frame, child }
  })
}

async function selectedIds(page: Page) {
  return page.evaluate(() => [
    ...(window.openPencilReactPhase1?.editor.state.selectedIds ?? []),
  ])
}

async function viewport(page: Page) {
  return page.evaluate(() => {
    const editor = window.openPencilReactPhase1?.editor
    if (!editor) {
      throw new Error("OpenPencil React test editor is not available")
    }

    return {
      panX: editor.state.panX,
      panY: editor.state.panY,
      zoom: editor.state.zoom,
    }
  })
}

async function pagePointForNode(page: Page, nodeId: string) {
  const canvas = page.getByTestId("open-pencil-canvas")
  const box = await canvas.boundingBox()
  if (!box) {
    throw new Error("Canvas bounds are unavailable")
  }

  const point = await page.evaluate((id) => {
    const editor = window.openPencilReactPhase1?.editor
    if (!editor) {
      throw new Error("OpenPencil React test editor is not available")
    }

    const node = editor.graph.getNode(id)
    if (!node) {
      throw new Error(`Node ${id} is missing`)
    }

    const abs = editor.graph.getAbsolutePosition(id)
    return {
      x: (abs.x + node.width / 2) * editor.state.zoom + editor.state.panX,
      y: (abs.y + node.height / 2) * editor.state.zoom + editor.state.panY,
    }
  }, nodeId)

  return { x: box.x + point.x, y: box.y + point.y }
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
  options?: { button?: "left" | "middle"; modifiers?: string[] }
) {
  for (const modifier of options?.modifiers ?? []) {
    await page.keyboard.down(modifier)
  }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down({ button: options?.button ?? "left" })
  await page.mouse.move(to.x, to.y, { steps: 10 })
  await page.mouse.up({ button: options?.button ?? "left" })
  for (const modifier of [...(options?.modifiers ?? [])].reverse()) {
    await page.keyboard.up(modifier)
  }
}

test.describe("React adapter Phase 1 canvas interactions", () => {
  test.beforeEach(async ({ page }) => {
    await waitForEditor(page)
  })

  test("click, shift-toggle, and empty-click selection work", async ({
    page,
  }) => {
    const ids = await setupScene(page)
    const overlapPoint = await pagePointForNode(page, ids.overlap)

    await page.mouse.click(overlapPoint.x, overlapPoint.y)
    await expect.poll(() => selectedIds(page)).toEqual([ids.overlap])

    await page.keyboard.down("Shift")
    const secondPoint = await pagePointForNode(page, ids.second)
    await page.mouse.click(secondPoint.x, secondPoint.y)
    await page.keyboard.up("Shift")
    await expect
      .poll(() => selectedIds(page))
      .toEqual([ids.overlap, ids.second])

    await page.keyboard.down("Shift")
    await page.mouse.click(overlapPoint.x, overlapPoint.y)
    await page.keyboard.up("Shift")
    await expect.poll(() => selectedIds(page)).toEqual([ids.second])

    const emptyPoint = await pagePointForCanvasPoint(page, -40, -40)
    await page.mouse.click(emptyPoint.x, emptyPoint.y)
    await expect.poll(() => selectedIds(page)).toEqual([])
  })

  test("marquee selects multiple visible nodes", async ({ page }) => {
    const ids = await setupScene(page)
    const from = await pagePointForCanvasPoint(page, 80, 80)
    const to = await pagePointForCanvasPoint(page, 410, 245)

    await dragMouse(page, from, to)

    await expect
      .poll(() => selectedIds(page))
      .toEqual([ids.first, ids.second, ids.overlap])
  })

  test("drag move commits undo state", async ({ page }) => {
    const ids = await setupScene(page)
    const start = await pagePointForCanvasPoint(page, 115, 115)

    await page.mouse.click(start.x, start.y)
    await dragMouse(page, start, { x: start.x + 80, y: start.y + 35 })

    const moved = await page.evaluate((id) => {
      const editor = window.openPencilReactPhase1?.editor
      if (!editor) {
        throw new Error("OpenPencil React test editor is not available")
      }
      return editor.graph.getNode(id)?.x
    }, ids.first)
    expect(moved).toBe(180)

    await page.evaluate(() => window.openPencilReactPhase1?.editor.undoAction())

    const restored = await page.evaluate((id) => {
      const editor = window.openPencilReactPhase1?.editor
      if (!editor) {
        throw new Error("OpenPencil React test editor is not available")
      }
      return editor.graph.getNode(id)?.x
    }, ids.first)
    expect(restored).toBe(100)
  })

  test("alt-drag duplicates and commits duplicate undo state", async ({
    page,
  }) => {
    const ids = await setupScene(page)
    const start = await pagePointForCanvasPoint(page, 115, 115)

    await page.mouse.click(start.x, start.y)
    await dragMouse(
      page,
      start,
      { x: start.x + 70, y: start.y },
      { modifiers: ["Alt"] }
    )

    const countAfterDuplicate = await page.evaluate(() => {
      const editor = window.openPencilReactPhase1?.editor
      if (!editor) {
        throw new Error("OpenPencil React test editor is not available")
      }
      return editor.graph.getChildren(editor.state.currentPageId).length
    })
    expect(countAfterDuplicate).toBe(5)

    await page.evaluate(() => window.openPencilReactPhase1?.editor.undoAction())

    const countAfterUndo = await page.evaluate(() => {
      const editor = window.openPencilReactPhase1?.editor
      if (!editor) {
        throw new Error("OpenPencil React test editor is not available")
      }
      return editor.graph.getChildren(editor.state.currentPageId).length
    })
    expect(countAfterUndo).toBe(4)
  })

  test("wheel pan and ctrl-wheel zoom update the viewport", async ({
    page,
  }) => {
    await setupScene(page)
    const before = await viewport(page)
    const point = await pagePointForCanvasPoint(page, 200, 200)

    await page.mouse.move(point.x, point.y)
    await page.mouse.wheel(100, 50)
    await expect
      .poll(async () => (await viewport(page)).panX)
      .toBeLessThan(before.panX)

    const beforeZoom = await viewport(page)
    await page.keyboard.down("Control")
    await page.mouse.wheel(0, -120)
    await page.keyboard.up("Control")
    await expect
      .poll(async () => (await viewport(page)).zoom)
      .toBeGreaterThan(beforeZoom.zoom)
  })

  test("hand, middle mouse, and spacebar pan update the viewport", async ({
    page,
  }) => {
    await setupScene(page)
    const start = await pagePointForCanvasPoint(page, 300, 260)

    await page.evaluate(() =>
      window.openPencilReactPhase1?.editor.setTool("HAND")
    )
    const beforeHand = await viewport(page)
    await dragMouse(page, start, { x: start.x + 50, y: start.y + 20 })
    await expect
      .poll(async () => (await viewport(page)).panX)
      .toBeGreaterThan(beforeHand.panX)

    await page.evaluate(() =>
      window.openPencilReactPhase1?.editor.setTool("SELECT")
    )
    const beforeMiddle = await viewport(page)
    await dragMouse(
      page,
      start,
      { x: start.x + 30, y: start.y + 20 },
      { button: "middle" }
    )
    await expect
      .poll(async () => (await viewport(page)).panX)
      .toBeGreaterThan(beforeMiddle.panX)

    const beforeSpace = await viewport(page)
    await page.keyboard.down("Space")
    await dragMouse(page, start, { x: start.x + 35, y: start.y + 20 })
    await page.keyboard.up("Space")
    await expect
      .poll(async () => (await viewport(page)).panX)
      .toBeGreaterThan(beforeSpace.panX)
  })

  test("nested frame child can be selected through scoped hit testing", async ({
    page,
  }) => {
    const ids = await setupScene(page)
    const childPoint = await pagePointForNode(page, ids.child)

    await page.mouse.click(childPoint.x, childPoint.y)

    await expect.poll(() => selectedIds(page)).toEqual([ids.child])
  })
})

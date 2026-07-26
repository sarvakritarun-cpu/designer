import { expect, test, type Page } from "@playwright/test"
import type { Editor, Tool } from "@open-pencil/core/editor"
import type { NodeType } from "@open-pencil/core/scene-graph"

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

async function clickCanvasPoint(page: Page, x: number, y: number) {
  const point = await pagePointForCanvasPoint(page, x, y)
  await page.mouse.click(point.x, point.y)
}

async function selectTool(page: Page, label: string) {
  const button = page.getByRole("button", { name: label })
  if ((await button.count()) > 0) {
    await button.click()
    return
  }

  const toolByLabel: Record<string, Tool> = {
    Ellipse: "ELLIPSE",
    Line: "LINE",
    Polygon: "POLYGON",
    Section: "SECTION",
    Star: "STAR",
  }
  const tool = toolByLabel[label]
  if (!tool) {
    throw new Error(`Tool button not found: ${label}`)
  }

  await page.evaluate((nextTool) => {
    window.openPencilReactPhase1?.editor.setTool(nextTool)
  }, tool)
}

async function editorSnapshot(page: Page) {
  return page.evaluate(() => {
    const editor = window.openPencilReactPhase1?.editor
    if (!editor) {
      throw new Error("OpenPencil React test editor is not available")
    }

    const selectedId = [...editor.state.selectedIds][0] ?? null
    const selected = selectedId ? editor.graph.getNode(selectedId) : null
    const pageNode = editor.graph.getNode(editor.state.currentPageId)

    return {
      activeTool: editor.state.activeTool as Tool,
      childCount: pageNode?.childIds.length ?? 0,
      editingTextId: editor.state.editingTextId,
      penActive: Boolean(editor.state.penState),
      selected: selected
        ? {
            id: selected.id,
            type: selected.type as NodeType,
            x: selected.x,
            y: selected.y,
            width: selected.width,
            height: selected.height,
            vectorRegions: selected.vectorNetwork?.regions.length ?? null,
            vectorVertices: selected.vectorNetwork?.vertices.length ?? null,
          }
        : null,
    }
  })
}

test.describe("React adapter Phase 3 drawing interactions", () => {
  test.beforeEach(async ({ page }) => {
    await waitForEditor(page)
    await resetScene(page)
  })

  test("rectangle drawing creates a selected undoable shape", async ({
    page,
  }) => {
    await selectTool(page, "Rectangle")
    const from = await pagePointForCanvasPoint(page, 100, 120)
    const to = await pagePointForCanvasPoint(page, 190, 170)

    await dragMouse(page, from, to)

    await expect
      .poll(async () => (await editorSnapshot(page)).selected)
      .toMatchObject({
        type: "RECTANGLE",
        x: 100,
        y: 120,
        width: 90,
        height: 50,
      })
    expect((await editorSnapshot(page)).activeTool).toBe("SELECT")

    await page.evaluate(() => window.openPencilReactPhase1?.editor.undoAction())

    await expect
      .poll(async () => (await editorSnapshot(page)).childCount)
      .toBe(0)
  })

  test("waits for shape creation to finish before focusing Fill", async ({
    page,
  }) => {
    await selectTool(page, "Rectangle")
    const from = await pagePointForCanvasPoint(page, 100, 120)
    const to = await pagePointForCanvasPoint(page, 190, 170)

    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    await page.mouse.move(to.x, to.y, { steps: 10 })

    const fillTrigger = page
      .getByTestId("inspector-fill")
      .locator('[data-slot="accordion-trigger"]')
    await expect(fillTrigger).toHaveAttribute("aria-expanded", "false")

    await page.mouse.up()
    await expect(fillTrigger).toHaveAttribute("aria-expanded", "true")
  })

  test("shift drawing constrains ellipse bounds", async ({ page }) => {
    await selectTool(page, "Ellipse")
    const from = await pagePointForCanvasPoint(page, 100, 100)
    const to = await pagePointForCanvasPoint(page, 150, 180)

    await dragMouse(page, from, to, ["Shift"])

    const snapshot = await editorSnapshot(page)
    expect(snapshot.selected).toMatchObject({
      type: "ELLIPSE",
      x: 100,
      y: 100,
      width: 80,
      height: 80,
    })
  })

  test("frame, section, line, polygon, and star tools create nodes", async ({
    page,
  }) => {
    const cases: Array<{ label: string; type: NodeType }> = [
      { label: "Frame", type: "FRAME" },
      { label: "Section", type: "SECTION" },
      { label: "Line", type: "LINE" },
      { label: "Polygon", type: "POLYGON" },
      { label: "Star", type: "STAR" },
    ]

    for (const { label, type } of cases) {
      await resetScene(page)
      await selectTool(page, label)
      const from = await pagePointForCanvasPoint(page, 80, 90)
      const to = await pagePointForCanvasPoint(page, 150, 145)

      await dragMouse(page, from, to)

      const snapshot = await editorSnapshot(page)
      expect(snapshot.selected).toMatchObject({
        type,
        x: 80,
        y: 90,
        width: 70,
        height: 55,
      })
      expect(snapshot.activeTool).toBe("SELECT")
    }
  })

  test("text tool creates a text node and starts editing", async ({ page }) => {
    await selectTool(page, "Text")
    await clickCanvasPoint(page, 160, 150)

    const snapshot = await editorSnapshot(page)
    expect(snapshot.selected).toMatchObject({
      type: "TEXT",
      x: 160,
      y: 150,
    })
    expect(snapshot.editingTextId).toBe(snapshot.selected?.id)
    expect(snapshot.activeTool).toBe("SELECT")
    await expect(
      page
        .getByTestId("inspector-typography")
        .locator('[data-slot="accordion-trigger"]')
    ).toHaveAttribute("aria-expanded", "true")
  })

  test("pen tool closes a vector path", async ({ page }) => {
    await selectTool(page, "Pen")
    await clickCanvasPoint(page, 100, 100)
    await clickCanvasPoint(page, 160, 100)
    await clickCanvasPoint(page, 160, 160)
    await clickCanvasPoint(page, 102, 102)

    await expect
      .poll(async () => (await editorSnapshot(page)).selected)
      .toMatchObject({
        type: "VECTOR",
        vectorRegions: 1,
        vectorVertices: 3,
      })
    expect((await editorSnapshot(page)).activeTool).toBe("SELECT")
  })

  test("pen escape cancels and enter commits an open path", async ({
    page,
  }) => {
    await selectTool(page, "Pen")
    await clickCanvasPoint(page, 100, 100)
    await page.keyboard.press("Escape")

    let snapshot = await editorSnapshot(page)
    expect(snapshot.penActive).toBe(false)
    expect(snapshot.childCount).toBe(0)
    expect(snapshot.activeTool).toBe("SELECT")

    await selectTool(page, "Pen")
    await clickCanvasPoint(page, 100, 100)
    await clickCanvasPoint(page, 160, 120)
    await page.keyboard.press("Enter")

    snapshot = await editorSnapshot(page)
    expect(snapshot.selected).toMatchObject({
      type: "VECTOR",
      vectorRegions: 0,
      vectorVertices: 2,
    })
    expect(snapshot.activeTool).toBe("SELECT")
  })
})

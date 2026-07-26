import { expect, test, type Page } from "@playwright/test"
import type { Editor } from "@open-pencil/core/editor"

declare global {
  interface Window {
    openPencilReactPhase1?: {
      editor: Editor
    }
  }
}

type AlignmentScene = {
  autoChild: string
  first: string
  frame: string
  key: string
  middle: string
  text: string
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

async function setupAlignmentScene(page: Page): Promise<AlignmentScene> {
  return page.evaluate(() => {
    const editor = window.openPencilReactPhase1?.editor
    if (!editor) throw new Error("OpenPencil React test editor is unavailable")
    const pageNode = editor.graph.getNode(editor.state.currentPageId)
    if (!pageNode) throw new Error("Current page is missing")

    for (const id of [...pageNode.childIds].reverse()) {
      editor.graph.deleteNode(id)
    }
    editor.clearSelection()

    const frame = editor.createShape("FRAME", 100, 100, 300, 200)
    editor.updateNode(frame, { name: "Parent frame" })
    const autoChild = editor.createShape("RECTANGLE", 40, 30, 60, 40, frame)
    editor.updateNode(autoChild, { name: "Parent child" })

    const first = editor.createShape("RECTANGLE", 500, 80, 40, 30)
    editor.updateNode(first, { name: "First shape" })
    const middle = editor.createShape("ELLIPSE", 590, 120, 60, 50)
    editor.updateNode(middle, { name: "Middle shape" })
    const text = editor.createShape("TEXT", 740, 170, 80, 40)
    editor.updateNode(text, { name: "Text layer", text: "Align me" })
    const key = editor.createShape("RECTANGLE", 900, 230, 100, 70)
    editor.updateNode(key, { name: "Key target" })

    editor.undo.clear()
    editor.requestRender()
    return { autoChild, first, frame, key, middle, text }
  })
}

async function select(page: Page, ids: string[]) {
  await page.evaluate((selection) => {
    const editor = window.openPencilReactPhase1?.editor
    if (!editor) throw new Error("OpenPencil React test editor is unavailable")
    editor.select(selection)
    editor.requestRender()
  }, ids)
  await expect(page.getByTestId("editor-inspector")).toBeVisible()
  const trigger = page
    .getByTestId("inspector-alignment")
    .locator('[data-slot="accordion-trigger"]')
  if ((await trigger.getAttribute("aria-expanded")) !== "true") {
    await trigger.click()
  }
}

async function nodePosition(page: Page, id: string) {
  return page.evaluate((nodeId) => {
    const node = window.openPencilReactPhase1?.editor.getNode(nodeId)
    if (!node) throw new Error(`Node not found: ${nodeId}`)
    return { height: node.height, width: node.width, x: node.x, y: node.y }
  }, id)
}

async function chooseReference(page: Page, name: string) {
  await page.getByRole("combobox", { name: "Align relative to" }).click()
  await page.getByRole("option", { name }).click()
}

test.describe("React adapter Phase 12 alignment", () => {
  test.beforeEach(async ({ page }) => {
    await waitForEditor(page)
  })

  test("aligns one shape to its parent and undoes atomically", async ({
    page,
  }) => {
    const scene = await setupAlignmentScene(page)
    await select(page, [scene.autoChild])

    const panel = page.getByTestId("inspector-alignment")
    await expect(panel).toContainText("Using parent")
    await panel.getByRole("button", { name: "Align right" }).click()

    await expect
      .poll(async () => (await nodePosition(page, scene.autoChild)).x)
      .toBe(240)
    await page.evaluate(() => window.openPencilReactPhase1?.editor.undoAction())
    await expect
      .poll(async () => (await nodePosition(page, scene.autoChild)).x)
      .toBe(40)
  })

  test("aligns shapes and text to selection bounds", async ({ page }) => {
    const scene = await setupAlignmentScene(page)
    await select(page, [scene.first, scene.text])

    const panel = page.getByTestId("inspector-alignment")
    await expect(panel).toContainText("Using selection bounds")
    await panel.getByRole("button", { name: "Align bottom" }).click()

    await expect
      .poll(async () => (await nodePosition(page, scene.first)).y)
      .toBe(180)
    expect((await nodePosition(page, scene.text)).y).toBe(170)
  })

  test("lets users choose a key object and keeps it stationary", async ({
    page,
  }) => {
    const scene = await setupAlignmentScene(page)
    await select(page, [scene.first, scene.text, scene.key])
    const textBefore = await nodePosition(page, scene.text)

    await chooseReference(page, "Key object")
    await page.getByRole("combobox", { name: "Key object" }).click()
    await page.getByRole("option", { name: "Text layer" }).click()
    const panel = page.getByTestId("inspector-alignment")
    await expect(panel).toContainText("Key: Text layer")
    await panel.getByRole("button", { name: "Align right" }).click()

    await expect
      .poll(async () => (await nodePosition(page, scene.first)).x)
      .toBe(780)
    await expect
      .poll(async () => (await nodePosition(page, scene.key)).x)
      .toBe(720)
    expect(await nodePosition(page, scene.text)).toEqual(textBefore)
  })

  test("distributes equal spacing with fixed endpoints", async ({ page }) => {
    const scene = await setupAlignmentScene(page)
    await select(page, [scene.first, scene.middle, scene.text])
    const firstBefore = await nodePosition(page, scene.first)
    const textBefore = await nodePosition(page, scene.text)

    await page
      .getByTestId("inspector-alignment")
      .getByRole("button", { name: "Distribute horizontal spacing" })
      .click()

    await expect
      .poll(async () => (await nodePosition(page, scene.middle)).x)
      .toBe(610)
    expect(await nodePosition(page, scene.first)).toEqual(firstBefore)
    expect(await nodePosition(page, scene.text)).toEqual(textBefore)
  })

  test("explains locked and auto-layout disabled states", async ({ page }) => {
    const scene = await setupAlignmentScene(page)
    await select(page, [scene.autoChild])
    await page.evaluate((id) => {
      const editor = window.openPencilReactPhase1!.editor
      editor.updateNode(id, { locked: true })
      editor.requestRender()
    }, scene.autoChild)

    const panel = page.getByTestId("inspector-alignment")
    await expect(panel).toContainText("Unlock the layers that need to move")
    await expect(
      panel.getByRole("button", { name: "Align left" })
    ).toBeDisabled()

    await page.evaluate(
      ({ child, frame }) => {
        const editor = window.openPencilReactPhase1!.editor
        editor.updateNode(child, { layoutPositioning: "AUTO", locked: false })
        editor.updateNode(frame, { layoutMode: "HORIZONTAL" })
        editor.requestRender()
      },
      { child: scene.autoChild, frame: scene.frame }
    )

    await expect(panel).toContainText(
      "Auto-layout children must use absolute positioning to align"
    )
    await expect(
      panel.getByRole("button", { name: "Align left" })
    ).toBeDisabled()
  })
})

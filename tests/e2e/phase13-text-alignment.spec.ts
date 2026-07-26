import { expect, test, type Page } from "@playwright/test"
import type { Editor } from "@open-pencil/core/editor"

declare global {
  interface Window {
    openPencilReactPhase1?: {
      editor: Editor
    }
  }
}

type TextAlignmentSnapshot = {
  horizontal: "CENTER" | "JUSTIFIED" | "LEFT" | "RIGHT"
  vertical: "BOTTOM" | "CENTER" | "TOP"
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

async function clearPage(page: Page) {
  await page.evaluate(() => {
    const editor = window.openPencilReactPhase1?.editor
    if (!editor) throw new Error("OpenPencil React test editor is unavailable")
    const pageNode = editor.graph.getNode(editor.state.currentPageId)
    if (!pageNode) throw new Error("Current page is missing")
    for (const id of [...pageNode.childIds].reverse()) {
      editor.graph.deleteNode(id)
    }
    editor.clearSelection()
    editor.undo.clear()
    editor.requestRender()
  })
}

async function openTypography(page: Page) {
  const section = page.getByTestId("inspector-typography")
  await expect(section).toBeVisible()
  const trigger = section.locator('[data-slot="accordion-trigger"]')
  if ((await trigger.getAttribute("aria-expanded")) !== "true") {
    await trigger.click()
  }
  return section
}

async function textAlignment(page: Page, id: string) {
  return page.evaluate((nodeId): TextAlignmentSnapshot => {
    const node = window.openPencilReactPhase1?.editor.getNode(nodeId)
    if (!node) throw new Error(`Text node is missing: ${nodeId}`)
    return {
      horizontal: node.textAlignHorizontal,
      vertical: node.textAlignVertical,
    }
  }, id)
}

test.describe("React adapter Phase 13 text alignment", () => {
  test.beforeEach(async ({ page }) => {
    await waitForEditor(page)
    await clearPage(page)
  })

  test("offers every Figma-style alignment option with active states and undo", async ({
    page,
  }) => {
    const id = await page.evaluate(() => {
      const editor = window.openPencilReactPhase1!.editor
      const text = editor.createShape("TEXT", 360, 220, 320, 180)
      editor.updateNode(text, {
        name: "Alignment sample",
        text: "First line of text\nSecond line",
        textAutoResize: "NONE",
      })
      editor.select([text])
      editor.undo.clear()
      editor.requestRender()
      return text
    })
    const section = await openTypography(page)

    await expect(
      section.getByRole("button", { name: "Align text left" })
    ).toHaveAttribute("aria-pressed", "true")
    await expect(
      section.getByRole("button", { name: "Align text to top" })
    ).toHaveAttribute("aria-pressed", "true")

    const horizontalOptions: Array<{
      label: string
      value: TextAlignmentSnapshot["horizontal"]
    }> = [
      { label: "Align text center", value: "CENTER" },
      { label: "Align text right", value: "RIGHT" },
      { label: "Justify text", value: "JUSTIFIED" },
      { label: "Align text left", value: "LEFT" },
    ]
    for (const option of horizontalOptions) {
      await section.getByRole("button", { name: option.label }).click()
      await expect
        .poll(async () => (await textAlignment(page, id)).horizontal)
        .toBe(option.value)
      await expect(
        section.getByRole("button", { name: option.label })
      ).toHaveAttribute("aria-pressed", "true")
    }

    const verticalOptions: Array<{
      label: string
      value: TextAlignmentSnapshot["vertical"]
    }> = [
      { label: "Align text to middle", value: "CENTER" },
      { label: "Align text to bottom", value: "BOTTOM" },
      { label: "Align text to top", value: "TOP" },
    ]
    for (const option of verticalOptions) {
      await section.getByRole("button", { name: option.label }).click()
      await expect
        .poll(async () => (await textAlignment(page, id)).vertical)
        .toBe(option.value)
      await expect(
        section.getByRole("button", { name: option.label })
      ).toHaveAttribute("aria-pressed", "true")
    }

    await section.getByRole("button", { name: "Justify text" }).click()
    await section.getByRole("button", { name: "Align text to bottom" }).click()
    await page.evaluate(() => window.openPencilReactPhase1!.editor.undoAction())
    await expect
      .poll(async () => (await textAlignment(page, id)).vertical)
      .toBe("TOP")
    await expect
      .poll(async () => (await textAlignment(page, id)).horizontal)
      .toBe("JUSTIFIED")
    await page.evaluate(() => window.openPencilReactPhase1!.editor.undoAction())
    await expect
      .poll(async () => (await textAlignment(page, id)).horizontal)
      .toBe("LEFT")
    await page.evaluate(() => {
      const editor = window.openPencilReactPhase1!.editor
      editor.redoAction()
      editor.redoAction()
    })
    await expect
      .poll(async () => await textAlignment(page, id))
      .toEqual({
        horizontal: "JUSTIFIED",
        vertical: "BOTTOM",
      })
  })

  test("shows mixed alignment and applies one atomic change to all selected text", async ({
    page,
  }) => {
    const ids = await page.evaluate(() => {
      const editor = window.openPencilReactPhase1!.editor
      const first = editor.createShape("TEXT", 300, 180, 240, 120)
      const second = editor.createShape("TEXT", 600, 180, 240, 120)
      editor.updateNode(first, { name: "First text", text: "First" })
      editor.updateNode(second, {
        name: "Second text",
        text: "Second",
        textAlignHorizontal: "RIGHT",
        textAlignVertical: "BOTTOM",
      })
      editor.select([first, second])
      editor.undo.clear()
      editor.requestRender()
      return { first, second }
    })
    const section = await openTypography(page)

    await expect(
      section.getByText("Mixed horizontal text alignment")
    ).toHaveCount(1)
    await expect(
      section.getByText("Mixed vertical text alignment")
    ).toHaveCount(1)
    await expect(
      section
        .getByRole("group", { name: "Horizontal text alignment" })
        .locator('button[aria-pressed="true"]')
    ).toHaveCount(0)

    await section.getByRole("button", { name: "Align text center" }).click()
    await section.getByRole("button", { name: "Align text to middle" }).click()
    await expect
      .poll(async () => await textAlignment(page, ids.first))
      .toEqual({
        horizontal: "CENTER",
        vertical: "CENTER",
      })
    await expect
      .poll(async () => await textAlignment(page, ids.second))
      .toEqual({
        horizontal: "CENTER",
        vertical: "CENTER",
      })

    await page.evaluate(() => window.openPencilReactPhase1!.editor.undoAction())
    await expect
      .poll(async () => await textAlignment(page, ids.first))
      .toEqual({
        horizontal: "CENTER",
        vertical: "TOP",
      })
    await expect
      .poll(async () => await textAlignment(page, ids.second))
      .toEqual({
        horizontal: "CENTER",
        vertical: "BOTTOM",
      })
    await page.evaluate(() => window.openPencilReactPhase1!.editor.undoAction())
    await expect
      .poll(async () => await textAlignment(page, ids.first))
      .toEqual({
        horizontal: "LEFT",
        vertical: "TOP",
      })
    await expect
      .poll(async () => await textAlignment(page, ids.second))
      .toEqual({
        horizontal: "RIGHT",
        vertical: "BOTTOM",
      })
  })

  test("changes only text nodes in heterogeneous selections and fits without overflow", async ({
    page,
  }) => {
    const ids = await page.evaluate(() => {
      const editor = window.openPencilReactPhase1!.editor
      const text = editor.createShape("TEXT", 320, 180, 280, 120)
      const rectangle = editor.createShape("RECTANGLE", 640, 180, 180, 120)
      editor.updateNode(text, { name: "Text target", text: "Only text moves" })
      editor.updateNode(rectangle, { name: "Shape target" })
      editor.select([text, rectangle])
      editor.undo.clear()
      editor.requestRender()
      return { rectangle, text }
    })
    const section = await openTypography(page)
    const controls = section.getByTestId("text-alignment-controls")

    expect(
      await controls.evaluate(
        (element) => element.scrollWidth - element.clientWidth
      )
    ).toBeLessThanOrEqual(0)
    expect(
      await controls.evaluate((element) => {
        const horizontal = element.querySelector(
          '[aria-label="Horizontal text alignment"]'
        )
        const vertical = element.querySelector(
          '[aria-label="Vertical text alignment"]'
        )
        if (!horizontal || !vertical) return -1
        return (
          vertical.getBoundingClientRect().left -
          horizontal.getBoundingClientRect().right
        )
      })
    ).toBeGreaterThanOrEqual(0)
    await section.getByRole("button", { name: "Align text right" }).click()
    await section.getByRole("button", { name: "Align text to bottom" }).click()

    await expect
      .poll(async () => await textAlignment(page, ids.text))
      .toEqual({
        horizontal: "RIGHT",
        vertical: "BOTTOM",
      })
    await expect
      .poll(async () => await textAlignment(page, ids.rectangle))
      .toEqual({
        horizontal: "LEFT",
        vertical: "TOP",
      })
  })

  test("remains available while editing empty auto-resizing text", async ({
    page,
  }) => {
    const id = await page.evaluate(() => {
      const editor = window.openPencilReactPhase1!.editor
      const text = editor.createShape("TEXT", 360, 220, 240, 80)
      editor.updateNode(text, {
        name: "Editable empty text",
        text: "",
        textAutoResize: "WIDTH_AND_HEIGHT",
      })
      editor.select([text])
      editor.state.editingTextId = text
      editor.undo.clear()
      editor.requestRender()
      return text
    })
    const section = await openTypography(page)

    await section.getByRole("button", { name: "Align text right" }).click()
    await section.getByRole("button", { name: "Align text to middle" }).click()
    await expect
      .poll(async () => await textAlignment(page, id))
      .toEqual({
        horizontal: "RIGHT",
        vertical: "CENTER",
      })
  })

  test("keeps pointer coordinates aligned with fixed-height text", async ({
    page,
  }) => {
    const id = await page.evaluate(() => {
      const editor = window.openPencilReactPhase1!.editor
      const text = editor.createShape("TEXT", 360, 220, 280, 220)
      editor.updateNode(text, {
        name: "Fixed-height editable text",
        text: "First line\nSecond line",
        textAutoResize: "NONE",
      })
      editor.select([text])
      editor.requestRender()
      return text
    })

    const metrics = await page.evaluate((nodeId) => {
      const editor = window.openPencilReactPhase1!.editor

      const inspect = (vertical: "BOTTOM" | "CENTER" | "TOP") => {
        editor.updateNode(nodeId, { textAlignVertical: vertical })
        editor.startTextEditing(nodeId)
        const state = editor.textEditor?.state
        const offset = state?.verticalOffset ?? -1
        editor.textEditor?.setCursorAt(10, offset + 10)
        const cursor = state?.cursor ?? -1
        editor.commitTextEdit()
        return {
          cursor,
          offset,
        }
      }

      return {
        bottom: inspect("BOTTOM"),
        center: inspect("CENTER"),
        top: inspect("TOP"),
      }
    }, id)

    expect(metrics.top.offset).toBe(0)
    expect(metrics.center.offset).toBeGreaterThan(0)
    expect(metrics.bottom.offset).toBeGreaterThan(metrics.center.offset)
    expect(metrics.center.cursor).toBe(metrics.top.cursor)
    expect(metrics.bottom.cursor).toBe(metrics.top.cursor)
  })
})

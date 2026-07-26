import { expect, test, type Page } from "@playwright/test"
import type { Editor } from "@open-pencil/core/editor"

declare global {
  interface Window {
    openPencilReactPhase1?: { editor: Editor }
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

async function createAndSelectRectangle(page: Page) {
  await page.evaluate(() => {
    const editor = window.openPencilReactPhase1?.editor
    if (!editor) throw new Error("Editor unavailable")
    const id = editor.createShape("RECTANGLE", 120, 120, 280, 180)
    editor.updateNode(id, {
      fills: [
        {
          color: { a: 1, b: 0.8, g: 0.4, r: 0.2 },
          opacity: 1,
          type: "SOLID",
          visible: true,
        },
      ],
      name: "Fill test rectangle",
    })
    editor.select([id])
    editor.requestRender()
  })

  const fillPanel = page.getByTestId("inspector-fill")
  await expect(
    fillPanel.locator('[data-slot="accordion-trigger"]')
  ).toHaveAttribute("aria-expanded", "true")
  await fillPanel.evaluate(async (element) => {
    await Promise.all(
      element
        .getAnimations({ subtree: true })
        .map((animation) => animation.finished.catch(() => undefined))
    )
  })
  return fillPanel
}

async function selectedFills(page: Page) {
  return page.evaluate(() => {
    const editor = window.openPencilReactPhase1?.editor
    const id = editor ? [...editor.state.selectedIds][0] : null
    return id ? editor?.getNode(id)?.fills : undefined
  })
}

test.describe("production fill editor", () => {
  test.beforeEach(async ({ page }) => {
    await waitForEditor(page)
  })

  test("opens a custom color popover without shifting the inspector and commits one undo entry", async ({
    page,
  }) => {
    const fillPanel = await createAndSelectRectangle(page)
    const strokePanel = page.getByTestId("inspector-stroke")
    const strokeY = await strokePanel.evaluate(
      (element) => element.getBoundingClientRect().y
    )

    await fillPanel.getByRole("button", { name: "Edit fill 1 color" }).click()
    const picker = page.getByRole("dialog", {
      name: "Edit fill 1 color picker",
    })
    await expect(picker).toBeVisible()
    await expect(
      picker.getByRole("combobox", { name: "Color format" })
    ).toBeVisible()
    await expect(picker.getByLabel("Hex color")).toBeVisible()
    await expect(picker.getByLabel("Opacity color channel")).toBeVisible()
    expect(
      await strokePanel.evaluate((element) => element.getBoundingClientRect().y)
    ).toBe(strokeY)

    await picker.getByLabel("Hex color").fill("00FF00")
    await picker.getByLabel("Hex color").press("Escape")
    await expect(picker.getByLabel("Hex color")).toHaveValue("3366CC")
    await expect
      .poll(async () => {
        const fill = (await selectedFills(page))?.[0]
        return Math.round((fill?.color.g ?? -1) * 255)
      })
      .toBe(102)

    await picker.getByLabel("Hex color").fill("FF0000")
    await picker.getByLabel("Hex color").press("Enter")

    await expect
      .poll(async () => {
        const fill = (await selectedFills(page))?.[0]
        return {
          b: Math.round((fill?.color.b ?? -1) * 255),
          g: Math.round((fill?.color.g ?? -1) * 255),
          r: Math.round((fill?.color.r ?? -1) * 255),
        }
      })
      .toEqual({ b: 0, g: 0, r: 255 })
    await expect
      .poll(() =>
        page.evaluate(() => window.openPencilReactPhase1?.editor.undo.undoLabel)
      )
      .toBe("Update fill color")

    await page.getByRole("button", { name: "Move", exact: true }).click()
    await expect(picker).toBeHidden()
    await page.evaluate(() => {
      const editor = window.openPencilReactPhase1?.editor
      editor?.undo.undo()
      editor?.requestRender()
    })
    await expect
      .poll(async () =>
        Math.round(((await selectedFills(page))?.[0]?.color.b ?? -1) * 10)
      )
      .toBe(8)
  })

  test("supports multiple fills, reordering, visibility, and removal", async ({
    page,
  }) => {
    const fillPanel = await createAndSelectRectangle(page)
    await fillPanel.getByRole("button", { name: "Add fill" }).click()

    await expect(fillPanel.getByTestId("fill-row-0")).toBeVisible()
    await expect(fillPanel.getByTestId("fill-row-1")).toBeVisible()
    await expect.poll(async () => (await selectedFills(page))?.length).toBe(2)

    await fillPanel
      .getByRole("button", { name: "Reorder fill 1" })
      .dragTo(fillPanel.getByTestId("fill-row-1"))
    await expect
      .poll(async () =>
        Math.round(((await selectedFills(page))?.[0]?.color.r ?? -1) * 10)
      )
      .toBe(0)

    await fillPanel.getByRole("button", { name: "Hide fill 1" }).click()
    await expect
      .poll(async () => (await selectedFills(page))?.[0]?.visible)
      .toBe(false)
    await fillPanel.getByRole("button", { name: "Remove fill 1" }).click()
    await expect.poll(async () => (await selectedFills(page))?.length).toBe(1)
  })

  test("adds, moves, keyboard-nudges, and removes gradient stops", async ({
    page,
  }) => {
    const fillPanel = await createAndSelectRectangle(page)
    await fillPanel.getByRole("combobox", { name: "Fill 1 type" }).click()
    await page.getByRole("option", { name: "Linear", exact: true }).click()
    await fillPanel.getByRole("button", { name: "Edit Linear fill" }).click()

    const editor = page.getByRole("dialog", { name: "Gradient editor" })
    const track = editor.locator(".relative.h-8").first()
    const trackBox = await track.boundingBox()
    if (!trackBox) throw new Error("Gradient track unavailable")
    await page.mouse.click(
      trackBox.x + trackBox.width * 0.5,
      trackBox.y + trackBox.height * 0.5
    )
    await expect
      .poll(async () => (await selectedFills(page))?.[0]?.gradientStops?.length)
      .toBe(3)

    const middleStop = editor.getByRole("button", { name: "Gradient stop 2" })
    await middleStop.focus()
    await middleStop.press("ArrowRight")
    await expect
      .poll(
        async () =>
          (await selectedFills(page))?.[0]?.gradientStops?.[1]?.position
      )
      .toBeCloseTo(0.51, 4)

    await middleStop.press("Delete")
    await expect
      .poll(async () => (await selectedFills(page))?.[0]?.gradientStops?.length)
      .toBe(2)
  })

  test("clamps opacity and restores a cancelled numeric preview", async ({
    page,
  }) => {
    const fillPanel = await createAndSelectRectangle(page)
    const opacity = fillPanel.getByRole("button", {
      name: "Fill 1 opacity",
    })

    await opacity.click()
    const field = fillPanel.getByRole("spinbutton")
    await field.fill("125")
    await field.press("Enter")
    await expect
      .poll(async () => (await selectedFills(page))?.[0]?.opacity)
      .toBe(1)

    await opacity.click()
    await fillPanel.getByRole("spinbutton").fill("25")
    await fillPanel.getByRole("spinbutton").press("Escape")
    await expect
      .poll(async () => (await selectedFills(page))?.[0]?.opacity)
      .toBe(1)
  })
})

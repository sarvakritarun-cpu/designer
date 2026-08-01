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

async function currentSavedAt(page: Page) {
  return page.evaluate(async () => {
    const request = indexedDB.open("designer-editor")
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const transaction = database.transaction("documents", "readonly")
    const getRequest = transaction.objectStore("documents").get("current")
    const savedAt = await new Promise<number>((resolve, reject) => {
      getRequest.onsuccess = () =>
        resolve(
          Number((getRequest.result as { savedAt?: unknown })?.savedAt ?? 0)
        )
      getRequest.onerror = () => reject(getRequest.error)
    })
    database.close()
    return savedAt
  })
}

async function waitForAutosave(page: Page, after = 0) {
  await expect
    .poll(() => currentSavedAt(page), { timeout: 15_000 })
    .toBeGreaterThan(after)
  return currentSavedAt(page)
}

test("restores document content, active page, and viewport after refresh", async ({
  page,
}) => {
  await waitForEditor(page)
  const savedBeforeChange = await currentSavedAt(page)

  const expected = await page.evaluate(async () => {
    const editor = window.openPencilReactPhase1?.editor
    if (!editor) throw new Error("Editor unavailable")

    const firstId = editor.createShape("RECTANGLE", 120, 130, 240, 160)
    editor.updateNode(firstId, {
      blendMode: "MULTIPLY",
      flipX: true,
      horizontalConstraint: "SCALE",
      isMask: true,
      maskType: "LUMINANCE",
      maxWidth: 480,
      minWidth: 120,
      name: "Persisted card",
    })
    const textId = editor.createShape("TEXT", 130, 150, 220, 80)
    editor.updateNode(textId, {
      fontFamily: "Avenir Next",
      fontWeight: 350,
      italic: true,
      maxLines: 2,
      name: "Persisted typography",
      text: "Lossless mixed typography",
      textTruncation: "ENDING",
    })
    const polygonId = editor.createShape("POLYGON", 400, 130, 120, 120)
    editor.updateNode(polygonId, {
      name: "Persisted polygon",
      pointCount: 9,
    })
    const secondPageId = editor.addPage("Saved page")
    await editor.switchPage(secondPageId)
    const secondId = editor.createShape("ELLIPSE", 40, 60, 90, 90)
    editor.updateNode(secondId, { name: "Persisted circle" })
    editor.pan(73, 41)
    editor.setZoomAroundPoint(1.75, 400, 300)

    return {
      panX: editor.state.panX,
      panY: editor.state.panY,
      zoom: editor.state.zoom,
    }
  })

  await waitForAutosave(page, savedBeforeChange)
  await page.reload()
  await expect(page.getByTestId("open-pencil-canvas")).toHaveAttribute(
    "data-ready",
    "true"
  )
  await page.waitForFunction(() =>
    Boolean(window.openPencilReactPhase1?.editor)
  )

  const restored = await page.evaluate(() => {
    const editor = window.openPencilReactPhase1?.editor
    if (!editor) throw new Error("Editor unavailable")
    return {
      nodes: [...editor.graph.getAllNodes()].map((node) => ({
        blendMode: node.blendMode,
        flipX: node.flipX,
        fontFamily: node.fontFamily,
        fontWeight: node.fontWeight,
        horizontalConstraint: node.horizontalConstraint,
        isMask: node.isMask,
        italic: node.italic,
        maskType: node.maskType,
        maxLines: node.maxLines,
        maxWidth: node.maxWidth,
        minWidth: node.minWidth,
        name: node.name,
        pointCount: node.pointCount,
        textTruncation: node.textTruncation,
      })),
      pageName: editor.graph.getNode(editor.state.currentPageId)?.name,
      panX: editor.state.panX,
      panY: editor.state.panY,
      zoom: editor.state.zoom,
    }
  })

  expect(restored.nodes).toContainEqual(
    expect.objectContaining({
      blendMode: "MULTIPLY",
      flipX: true,
      horizontalConstraint: "SCALE",
      isMask: true,
      maskType: "LUMINANCE",
      maxWidth: 480,
      minWidth: 120,
      name: "Persisted card",
    })
  )
  expect(restored.nodes).toContainEqual(
    expect.objectContaining({
      fontFamily: "Avenir Next",
      fontWeight: 350,
      italic: true,
      maxLines: 2,
      name: "Persisted typography",
      textTruncation: "ENDING",
    })
  )
  expect(restored.nodes).toContainEqual(
    expect.objectContaining({ name: "Persisted polygon", pointCount: 9 })
  )
  expect(restored.nodes).toContainEqual(
    expect.objectContaining({ name: "Persisted circle" })
  )
  expect(restored.pageName).toBe("Saved page")
  expect(restored.panX).toBeCloseTo(expected.panX)
  expect(restored.panY).toBeCloseTo(expected.panY)
  expect(restored.zoom).toBeCloseTo(expected.zoom)
})

test("blocks a second editor tab until the first tab closes", async ({
  context,
  page,
}) => {
  await waitForEditor(page)
  const secondPage = await context.newPage()
  await secondPage.goto("/design?test")
  await expect(
    secondPage.getByRole("heading", { name: "Design open in another tab" })
  ).toBeVisible()

  await page.close()
  await secondPage.getByRole("button", { name: "Retry" }).click()
  await expect(secondPage.getByTestId("open-pencil-canvas")).toHaveAttribute(
    "data-ready",
    "true"
  )
})

test("autosaves without showing status or actions in the toolbar", async ({
  page,
}) => {
  await waitForEditor(page)
  await expect(
    page.getByRole("button", { name: /Document autosave/i })
  ).toHaveCount(0)
  const savedBeforeChange = await currentSavedAt(page)

  await page.evaluate(() => {
    const editor = window.openPencilReactPhase1?.editor
    if (!editor) throw new Error("Editor unavailable")
    const id = editor.createShape("RECTANGLE", 20, 20, 100, 100)
    editor.updateNode(id, { name: "Background save" })
  })
  await waitForAutosave(page, savedBeforeChange)
  await expect(
    page.getByRole("button", { name: /Document autosave/i })
  ).toHaveCount(0)
})

test("restores the previous generation when the current autosave is corrupt", async ({
  page,
}) => {
  await waitForEditor(page)
  const savedBeforeFirstChange = await currentSavedAt(page)
  await page.evaluate(() => {
    const editor = window.openPencilReactPhase1?.editor
    if (!editor) throw new Error("Editor unavailable")
    const id = editor.createShape("RECTANGLE", 20, 20, 100, 100)
    editor.updateNode(id, { name: "Previous generation" })
  })
  const firstSavedAt = await waitForAutosave(page, savedBeforeFirstChange)

  await page.evaluate(() => {
    const editor = window.openPencilReactPhase1?.editor
    if (!editor) throw new Error("Editor unavailable")
    const id = editor.createShape("ELLIPSE", 160, 20, 100, 100)
    editor.updateNode(id, { name: "Current generation" })
  })
  await waitForAutosave(page, firstSavedAt)

  await page.evaluate(async () => {
    const request = indexedDB.open("designer-editor")
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const transaction = database.transaction("documents", "readwrite")
    const store = transaction.objectStore("documents")
    const getRequest = store.get("current")
    const current = await new Promise<Record<string, unknown>>(
      (resolve, reject) => {
        getRequest.onsuccess = () =>
          resolve(getRequest.result as Record<string, unknown>)
        getRequest.onerror = () => reject(getRequest.error)
      }
    )
    store.put({ ...current, data: Uint8Array.from([1, 2, 3]) })
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve()
      transaction.onerror = () => reject(transaction.error)
      transaction.onabort = () => reject(transaction.error)
    })
    database.close()
  })

  await page.reload()
  await expect(
    page.getByRole("heading", { name: "This autosave needs recovery" })
  ).toBeVisible()
  await page.getByRole("button", { name: "Restore previous save" }).click()
  await expect(page.getByTestId("open-pencil-canvas")).toHaveAttribute(
    "data-ready",
    "true"
  )
  await page.waitForFunction(() =>
    Boolean(window.openPencilReactPhase1?.editor)
  )

  const names = await page.evaluate(() =>
    [...(window.openPencilReactPhase1?.editor.graph.getAllNodes() ?? [])].map(
      (node) => node.name
    )
  )
  expect(names).toContain("Previous generation")
  expect(names).not.toContain("Current generation")
})

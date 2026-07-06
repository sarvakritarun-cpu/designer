import { createEditor } from "@workspace/open-pencil-react"

export function createEmptyEditor() {
  return createEditor({
    getViewportSize: () => ({
      width: window.innerWidth,
      height: window.innerHeight,
    }),
  })
}

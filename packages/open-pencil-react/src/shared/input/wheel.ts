import type { Editor } from "@open-pencil/core/editor"

type WheelAccum = {
  deltaX: number
  deltaY: number
  zoomScale: number
  zoomCenterX: number
  zoomCenterY: number
  hasZoom: boolean
}

const WHEEL_ZOOM_SPEED = 1.25

function isMacOs() {
  return (
    typeof navigator !== "undefined" &&
    /Mac|iPhone|iPad|iPod/.test(navigator.platform)
  )
}

export function normalizeWheelDelta(event: WheelEvent) {
  let { deltaX, deltaY } = event

  if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) {
    deltaX *= 40
    deltaY *= 40
  } else if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) {
    deltaX *= 800
    deltaY *= 800
  }

  return { dx: deltaX, dy: deltaY }
}

function wheelDeltaModeScale(event: WheelEvent) {
  if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) {
    return 0.05
  }
  return event.deltaMode ? 1 : 0.002
}

export function wheelZoomDelta(event: WheelEvent) {
  const factor = event.ctrlKey && isMacOs() ? 10 : 1
  return -event.deltaY * wheelDeltaModeScale(event) * factor * WHEEL_ZOOM_SPEED
}

export function createWheelPanZoom(editor: Editor) {
  const accum: WheelAccum = {
    deltaX: 0,
    deltaY: 0,
    zoomScale: 1,
    zoomCenterX: 0,
    zoomCenterY: 0,
    hasZoom: false,
  }
  let frame: number | null = null

  function flush() {
    frame = null
    editor.setHoveredNode(null)

    if (accum.hasZoom) {
      editor.setZoomAroundPoint(
        editor.state.zoom * accum.zoomScale,
        accum.zoomCenterX,
        accum.zoomCenterY
      )
    } else {
      editor.pan(accum.deltaX, accum.deltaY)
    }

    accum.deltaX = 0
    accum.deltaY = 0
    accum.zoomScale = 1
    accum.hasZoom = false
  }

  function schedule() {
    if (frame !== null) {
      return
    }
    frame = requestAnimationFrame(flush)
  }

  function handleWheel(event: WheelEvent, canvas: HTMLCanvasElement) {
    const { dx, dy } = normalizeWheelDelta(event)

    if (event.ctrlKey || event.metaKey) {
      const rect = canvas.getBoundingClientRect()
      accum.zoomCenterX = event.clientX - rect.left
      accum.zoomCenterY = event.clientY - rect.top
      accum.zoomScale *= 2 ** wheelZoomDelta(event)
      accum.hasZoom = true
    } else {
      accum.deltaX -= dx
      accum.deltaY -= dy
    }

    schedule()
  }

  function cancel() {
    if (frame !== null) {
      cancelAnimationFrame(frame)
      frame = null
    }
  }

  return { handleWheel, cancel }
}

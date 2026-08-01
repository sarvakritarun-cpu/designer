/// <reference lib="webworker" />

import {
  decodeNativeSnapshotInline,
  encodeNativeSnapshotInline,
  type NativeSnapshotCapture,
} from "./native-snapshot"

type Request =
  | { id: string; operation: "decode"; value: Uint8Array }
  | { id: string; operation: "encode"; value: NativeSnapshotCapture }

self.addEventListener("message", (event: MessageEvent<Request>) => {
  const { id, operation, value } = event.data
  try {
    const result =
      operation === "encode"
        ? encodeNativeSnapshotInline(value)
        : decodeNativeSnapshotInline(value)
    self.postMessage({ id, ok: true, value: result })
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : String(error),
      id,
      ok: false,
    })
  }
})

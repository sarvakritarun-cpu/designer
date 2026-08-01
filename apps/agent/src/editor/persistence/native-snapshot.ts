import { Decoder, Encoder } from "cbor-x"
import { gunzipSync, gzipSync } from "fflate"
import {
  deserializeSceneGraph,
  SceneGraph,
  serializeSceneGraph,
  type SceneNode,
  type SerializedSceneGraph,
} from "@open-pencil/core/scene-graph"

import type { StoredViewport } from "./document-store"

export const NATIVE_DOCUMENT_CODEC = "open-pencil-native-v1" as const
export const NATIVE_SNAPSHOT_SCHEMA_VERSION = 1 as const
export const MAX_NATIVE_SNAPSHOT_BYTES = 64 * 1024 * 1024
export const MAX_NATIVE_SNAPSHOT_UNCOMPRESSED_BYTES = 256 * 1024 * 1024

const MAX_NATIVE_SNAPSHOT_NODES = 250_000
const HEADER_LENGTH = 16
const MAGIC = Uint8Array.of(0x4f, 0x50, 0x44, 0x53) // OPDS
const FORMAT_VERSION = 1
const COMPRESSION_GZIP = 1

const encoder = new Encoder({ structuredClone: true, useRecords: false })
const decoder = new Decoder({ useRecords: false })

export type NativeSnapshotEditorState = {
  activePageId: string
  activePageIndex: number
  documentTitle: string
  viewport: StoredViewport
}

export type NativeSnapshotCapture = {
  capturedAt: number
  editorState: NativeSnapshotEditorState
  graph: SerializedSceneGraph
  schemaVersion: typeof NATIVE_SNAPSHOT_SCHEMA_VERSION
}

export type DecodedNativeSnapshot = {
  capturedAt: number
  editorState: NativeSnapshotEditorState
  graph: SceneGraph
}

type WorkerRequest =
  | { id: string; operation: "decode"; value: Uint8Array }
  | { id: string; operation: "encode"; value: NativeSnapshotCapture }

type WorkerResponse =
  | { error: string; id: string; ok: false }
  | { id: string; ok: true; value: NativeSnapshotCapture | Uint8Array }

let codecWorker: Worker | null = null
const workerRequests = new Map<
  string,
  {
    reject(reason: Error): void
    resolve(value: NativeSnapshotCapture | Uint8Array): void
  }
>()

function asError(reason: unknown) {
  return reason instanceof Error ? reason : new Error(String(reason))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value)
}

function finiteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value)
}

function isEditorState(value: unknown): value is NativeSnapshotEditorState {
  if (!isRecord(value) || !isRecord(value.viewport)) return false
  return (
    typeof value.activePageId === "string" &&
    Number.isInteger(value.activePageIndex) &&
    Number(value.activePageIndex) >= 0 &&
    typeof value.documentTitle === "string" &&
    finiteNumber(value.viewport.panX) &&
    finiteNumber(value.viewport.panY) &&
    finiteNumber(value.viewport.zoom) &&
    value.viewport.zoom >= 0.02 &&
    value.viewport.zoom <= 256
  )
}

function validateSerializedGraph(value: unknown): SerializedSceneGraph {
  if (!isRecord(value)) throw new Error("Native snapshot graph is invalid.")
  if (typeof value.rootId !== "string") {
    throw new Error("Native snapshot root is invalid.")
  }
  if (!Array.isArray(value.nodes) || value.nodes.length === 0) {
    throw new Error("Native snapshot has no scene nodes.")
  }
  if (value.nodes.length > MAX_NATIVE_SNAPSHOT_NODES) {
    throw new Error("Native snapshot contains too many scene nodes.")
  }
  if (
    !Array.isArray(value.images) ||
    !Array.isArray(value.variables) ||
    !Array.isArray(value.variableCollections) ||
    !Array.isArray(value.activeMode) ||
    !Array.isArray(value.instanceIndex)
  ) {
    throw new Error("Native snapshot collections are invalid.")
  }
  for (const collection of [
    value.images,
    value.variables,
    value.variableCollections,
    value.activeMode,
    value.instanceIndex,
  ]) {
    if (collection.length > MAX_NATIVE_SNAPSHOT_NODES) {
      throw new Error("Native snapshot collection exceeds its limit.")
    }
  }
  for (const entry of value.images) {
    if (
      !Array.isArray(entry) ||
      entry.length !== 2 ||
      typeof entry[0] !== "string" ||
      !(entry[1] instanceof Uint8Array)
    ) {
      throw new Error("Native snapshot image collection is invalid.")
    }
  }
  for (const entry of [...value.variables, ...value.variableCollections]) {
    if (
      !Array.isArray(entry) ||
      entry.length !== 2 ||
      typeof entry[0] !== "string" ||
      !isRecord(entry[1])
    ) {
      throw new Error("Native snapshot variable collection is invalid.")
    }
    if (entry[1].id !== entry[0]) {
      throw new Error("Native snapshot variable IDs are inconsistent.")
    }
  }
  for (const entry of value.activeMode) {
    if (
      !Array.isArray(entry) ||
      entry.length !== 2 ||
      typeof entry[0] !== "string" ||
      typeof entry[1] !== "string"
    ) {
      throw new Error("Native snapshot active variable modes are invalid.")
    }
  }
  for (const entry of value.instanceIndex) {
    if (
      !Array.isArray(entry) ||
      entry.length !== 2 ||
      typeof entry[0] !== "string" ||
      !Array.isArray(entry[1]) ||
      entry[1].some((nodeId) => typeof nodeId !== "string")
    ) {
      throw new Error("Native snapshot component index is invalid.")
    }
  }

  const nodes = new Map<string, SceneNode>()
  for (const entry of value.nodes) {
    if (
      !Array.isArray(entry) ||
      entry.length !== 2 ||
      typeof entry[0] !== "string" ||
      !isRecord(entry[1]) ||
      entry[1].id !== entry[0] ||
      typeof entry[1].type !== "string" ||
      !Array.isArray(entry[1].childIds)
    ) {
      throw new Error("Native snapshot contains an invalid scene node.")
    }
    if (nodes.has(entry[0])) {
      throw new Error("Native snapshot contains duplicate scene node IDs.")
    }
    nodes.set(entry[0], entry[1] as unknown as SceneNode)
  }

  const root = nodes.get(value.rootId)
  if (!root) throw new Error("Native snapshot root node is missing.")
  if (root.type !== "FRAME") {
    throw new Error("Native snapshot root node type is invalid.")
  }
  if (root.parentId !== null) {
    throw new Error("Native snapshot root node has a parent.")
  }

  for (const node of nodes.values()) {
    const childIds = new Set(node.childIds)
    if (childIds.size !== node.childIds.length) {
      throw new Error("Native snapshot contains duplicate child references.")
    }
    if (node.id !== value.rootId) {
      if (!node.parentId || !nodes.has(node.parentId)) {
        throw new Error("Native snapshot contains an orphaned scene node.")
      }
    }
    for (const childId of node.childIds) {
      const child = nodes.get(childId)
      if (!child || child.parentId !== node.id) {
        throw new Error(
          "Native snapshot parent-child relationships are invalid."
        )
      }
    }
  }

  const visited = new Set<string>()
  const visiting = new Set<string>()
  const visit = (nodeId: string) => {
    if (visiting.has(nodeId)) {
      throw new Error("Native snapshot scene graph contains a cycle.")
    }
    if (visited.has(nodeId)) return
    visiting.add(nodeId)
    const node = nodes.get(nodeId)
    if (!node) throw new Error("Native snapshot references a missing node.")
    for (const childId of node.childIds) visit(childId)
    visiting.delete(nodeId)
    visited.add(nodeId)
  }
  visit(value.rootId)
  if (visited.size !== nodes.size) {
    throw new Error("Native snapshot contains unreachable scene nodes.")
  }
  if (root.childIds.every((childId) => nodes.get(childId)?.type !== "CANVAS")) {
    throw new Error("Native snapshot contains no design page.")
  }
  for (const [componentId, instanceIds] of value.instanceIndex) {
    const component = nodes.get(componentId)
    if (!component || component.type !== "COMPONENT") {
      throw new Error("Native snapshot component index has an invalid owner.")
    }
    for (const instanceId of instanceIds) {
      const instance = nodes.get(instanceId)
      if (
        !instance ||
        instance.type !== "INSTANCE" ||
        instance.componentId !== componentId
      ) {
        throw new Error("Native snapshot component index is inconsistent.")
      }
    }
  }

  return value as unknown as SerializedSceneGraph
}

function validateCapture(value: unknown): NativeSnapshotCapture {
  if (
    !isRecord(value) ||
    value.schemaVersion !== NATIVE_SNAPSHOT_SCHEMA_VERSION ||
    !finiteNumber(value.capturedAt) ||
    !isEditorState(value.editorState)
  ) {
    throw new Error("Native snapshot envelope is invalid or unsupported.")
  }
  const graph = validateSerializedGraph(value.graph)
  const pages = graph.nodes
    .filter(
      ([, node]) => node.parentId === graph.rootId && node.type === "CANVAS"
    )
    .map(([id]) => id)
  const requestedPage = value.editorState.activePageId
  const activePageId = pages.includes(requestedPage)
    ? requestedPage
    : (pages[value.editorState.activePageIndex] ?? pages[0])
  if (!activePageId) {
    throw new Error("Native snapshot has no valid active page fallback.")
  }
  return {
    capturedAt: value.capturedAt,
    editorState: {
      ...value.editorState,
      activePageId,
      activePageIndex: pages.indexOf(activePageId),
    },
    graph,
    schemaVersion: NATIVE_SNAPSHOT_SCHEMA_VERSION,
  }
}

export function captureNativeDocumentSnapshot(
  graph: SceneGraph,
  editorState: NativeSnapshotEditorState
): NativeSnapshotCapture {
  return structuredClone({
    capturedAt: Date.now(),
    editorState,
    graph: serializeSceneGraph(graph),
    schemaVersion: NATIVE_SNAPSHOT_SCHEMA_VERSION,
  })
}

function writeHeader(uncompressedLength: number) {
  const header = new Uint8Array(HEADER_LENGTH)
  header.set(MAGIC, 0)
  const view = new DataView(header.buffer)
  view.setUint8(4, FORMAT_VERSION)
  view.setUint8(5, COMPRESSION_GZIP)
  view.setUint16(6, HEADER_LENGTH, true)
  view.setUint32(8, uncompressedLength, true)
  return header
}

function readHeader(data: Uint8Array) {
  if (data.byteLength < HEADER_LENGTH) {
    throw new Error("Native snapshot is truncated.")
  }
  if (MAGIC.some((byte, index) => data[index] !== byte)) {
    throw new Error("Native snapshot has an invalid signature.")
  }
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  if (view.getUint8(4) !== FORMAT_VERSION) {
    throw new Error("Native snapshot format version is unsupported.")
  }
  if (view.getUint8(5) !== COMPRESSION_GZIP) {
    throw new Error("Native snapshot compression is unsupported.")
  }
  const headerLength = view.getUint16(6, true)
  const uncompressedLength = view.getUint32(8, true)
  if (headerLength !== HEADER_LENGTH) {
    throw new Error("Native snapshot header is invalid.")
  }
  if (
    uncompressedLength === 0 ||
    uncompressedLength > MAX_NATIVE_SNAPSHOT_UNCOMPRESSED_BYTES
  ) {
    throw new Error("Native snapshot decompressed size is invalid.")
  }
  return { headerLength, uncompressedLength }
}

export function encodeNativeSnapshotInline(capture: NativeSnapshotCapture) {
  const payload = new Uint8Array(encoder.encode(validateCapture(capture)))
  if (payload.byteLength > MAX_NATIVE_SNAPSHOT_UNCOMPRESSED_BYTES) {
    throw new Error("Native snapshot exceeds the decompressed size limit.")
  }
  const compressed = gzipSync(payload, { level: 6 })
  const output = new Uint8Array(HEADER_LENGTH + compressed.byteLength)
  output.set(writeHeader(payload.byteLength), 0)
  output.set(compressed, HEADER_LENGTH)
  if (output.byteLength > MAX_NATIVE_SNAPSHOT_BYTES) {
    throw new Error("Native snapshot exceeds the 64 MiB storage limit.")
  }
  return output
}

export function decodeNativeSnapshotInline(data: Uint8Array) {
  if (data.byteLength > MAX_NATIVE_SNAPSHOT_BYTES) {
    throw new Error("Native snapshot exceeds the 64 MiB storage limit.")
  }
  const { headerLength, uncompressedLength } = readHeader(data)
  const compressed = data.subarray(headerLength)
  if (compressed.byteLength < 18) {
    throw new Error("Native snapshot compressed payload is truncated.")
  }
  const gzipLength = new DataView(
    compressed.buffer,
    compressed.byteOffset + compressed.byteLength - 4,
    4
  ).getUint32(0, true)
  if (gzipLength !== uncompressedLength) {
    throw new Error("Native snapshot gzip length does not match its header.")
  }
  const payload = gunzipSync(compressed, {
    out: new Uint8Array(uncompressedLength),
  })
  if (payload.byteLength !== uncompressedLength) {
    throw new Error("Native snapshot decompressed length does not match.")
  }
  return validateCapture(decoder.decode(payload))
}

function workerAvailable() {
  return typeof Worker !== "undefined" && typeof window !== "undefined"
}

function getCodecWorker() {
  if (codecWorker) return codecWorker
  codecWorker = new Worker(
    new URL("./native-snapshot.worker.ts", import.meta.url),
    {
      type: "module",
    }
  )
  codecWorker.addEventListener(
    "message",
    (event: MessageEvent<WorkerResponse>) => {
      const pending = workerRequests.get(event.data.id)
      if (!pending) return
      workerRequests.delete(event.data.id)
      if (event.data.ok) pending.resolve(event.data.value)
      else pending.reject(new Error(event.data.error))
    }
  )
  codecWorker.addEventListener("error", (event) => {
    const error = new Error(event.message || "Native snapshot worker failed.")
    for (const pending of workerRequests.values()) pending.reject(error)
    workerRequests.clear()
    codecWorker?.terminate()
    codecWorker = null
  })
  return codecWorker
}

function runCodecWorker(request: WorkerRequest) {
  return new Promise<NativeSnapshotCapture | Uint8Array>((resolve, reject) => {
    workerRequests.set(request.id, { reject, resolve })
    getCodecWorker().postMessage(request)
  })
}

export async function encodeNativeDocumentSnapshot(
  capture: NativeSnapshotCapture
) {
  if (!workerAvailable()) return encodeNativeSnapshotInline(capture)
  try {
    return (await runCodecWorker({
      id: crypto.randomUUID(),
      operation: "encode",
      value: capture,
    })) as Uint8Array
  } catch (error) {
    console.warn(
      "Native snapshot worker encoding failed; using main thread.",
      asError(error)
    )
    return encodeNativeSnapshotInline(capture)
  }
}

export async function decodeNativeDocumentSnapshot(
  data: Uint8Array
): Promise<DecodedNativeSnapshot> {
  let capture: NativeSnapshotCapture
  if (workerAvailable()) {
    try {
      capture = (await runCodecWorker({
        id: crypto.randomUUID(),
        operation: "decode",
        value: data.slice(),
      })) as NativeSnapshotCapture
    } catch (error) {
      console.warn(
        "Native snapshot worker decoding failed; using main thread.",
        asError(error)
      )
      capture = decodeNativeSnapshotInline(data)
    }
  } else {
    capture = decodeNativeSnapshotInline(data)
  }
  return {
    capturedAt: capture.capturedAt,
    editorState: capture.editorState,
    graph: deserializeSceneGraph(capture.graph),
  }
}

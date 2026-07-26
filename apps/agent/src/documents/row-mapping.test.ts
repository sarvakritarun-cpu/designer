import { DesignerDocumentDetailSchema } from "@workspace/agent-contracts"
import { describe, expect, it } from "vitest"

import {
  mapDocumentRow,
  mapVersionRow,
  serializePostgresTimestamp,
} from "./row-mapping"

describe("raw document row mapping", () => {
  it("maps postgres snake_case document rows to the API model", () => {
    const createdAt = new Date("2026-07-26T17:30:00.000Z")
    const updatedAt = new Date("2026-07-26T17:31:00.000Z")

    const mapped = mapDocumentRow({
      created_at: createdAt,
      current_version_id: null,
      deleted_at: null,
      id: "1127ebf2-2c87-4478-9614-4f533caf9669",
      owner_id: "owner",
      revision: "0",
      room_id: "bd67d250-01bf-43d5-9e73-d9a4a2e32646",
      title: "Untitled",
      updated_at: updatedAt,
      view_state: {
        activePageId: "",
        activePageIndex: 0,
        panX: 0,
        panY: 0,
        zoom: 1,
      },
    })

    expect(mapped).toEqual({
      createdAt,
      currentVersionId: null,
      deletedAt: null,
      id: "1127ebf2-2c87-4478-9614-4f533caf9669",
      ownerId: "owner",
      revision: 0,
      roomId: "bd67d250-01bf-43d5-9e73-d9a4a2e32646",
      title: "Untitled",
      updatedAt,
      viewState: {
        activePageId: "",
        activePageIndex: 0,
        panX: 0,
        panY: 0,
        zoom: 1,
      },
    })
    expect(
      DesignerDocumentDetailSchema.parse({
        createdAt: mapped.createdAt.toISOString(),
        currentVersionId: mapped.currentVersionId,
        deletedAt: null,
        id: mapped.id,
        revision: mapped.revision,
        roomId: mapped.roomId,
        title: mapped.title,
        updatedAt: mapped.updatedAt.toISOString(),
        viewState: mapped.viewState,
      })
    ).toMatchObject({
      id: "1127ebf2-2c87-4478-9614-4f533caf9669",
      revision: 0,
    })
  })

  it("normalizes timestamp strings returned by transaction queries", () => {
    const mapped = mapDocumentRow({
      created_at: "2026-07-26T17:30:00.000Z",
      current_version_id: null,
      deleted_at: "2026-07-27T17:30:00.000Z",
      id: "1127ebf2-2c87-4478-9614-4f533caf9669",
      owner_id: "owner",
      revision: "0",
      room_id: "bd67d250-01bf-43d5-9e73-d9a4a2e32646",
      title: "Untitled",
      updated_at: "2026-07-26T17:31:00.000Z",
      view_state: {
        activePageId: "",
        activePageIndex: 0,
        panX: 0,
        panY: 0,
        zoom: 1,
      },
    })

    expect(mapped.createdAt).toEqual(new Date("2026-07-26T17:30:00.000Z"))
    expect(mapped.updatedAt).toEqual(new Date("2026-07-26T17:31:00.000Z"))
    expect(mapped.deletedAt).toEqual(new Date("2026-07-27T17:30:00.000Z"))
  })

  it("normalizes bigint version fields returned by raw postgres queries", () => {
    expect(
      mapVersionRow({
        base_revision: "4",
        byte_length: 1024n,
        client_save_id: "2c527f8f-903d-4cd8-b3d8-da564e5e6928",
        codec: "open-pencil-fig",
        committed_at: "2026-07-26T17:31:00.000Z",
        created_at: "2026-07-26T17:30:00.000Z",
        document_id: "1127ebf2-2c87-4478-9614-4f533caf9669",
        etag: null,
        id: "2b6f75c4-54aa-4ec3-a33d-7c04561388cf",
        r2_key: "users/owner/documents/document/versions/version.fig",
        revision: null,
        sha256: "0".repeat(64),
        source: "autosave",
        status: "pending",
      })
    ).toMatchObject({
      baseRevision: 4,
      byteLength: 1024,
      committedAt: new Date("2026-07-26T17:31:00.000Z"),
      createdAt: new Date("2026-07-26T17:30:00.000Z"),
      revision: null,
    })
  })

  it("serializes Date parameters for raw postgres transaction queries", () => {
    expect(
      serializePostgresTimestamp(
        new Date("2026-07-26T17:30:00.000Z"),
        "test.timestamp"
      )
    ).toBe("2026-07-26T17:30:00.000Z")

    expect(() =>
      serializePostgresTimestamp(new Date("invalid"), "test.timestamp")
    ).toThrow("test.timestamp is not a valid timestamp.")
  })
})

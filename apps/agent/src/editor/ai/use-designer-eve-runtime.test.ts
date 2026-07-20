import {
  createAssetId,
  encodeDesignerAssetFilename,
} from "@workspace/agent-contracts"
import { describe, expect, it } from "vitest"

import {
  getReplayedAttachments,
  toDesignerTokenUsage,
} from "./use-designer-eve-runtime"

describe("Designer Eve message recovery", () => {
  it("reconstructs durable image attachments from Eve file metadata", () => {
    const assetId = createAssetId("123e4567-e89b-42d3-a456-426614174000")
    const attachments = getReplayedAttachments(
      {
        messages: [
          {
            id: "message-1",
            parts: [
              {
                filename: encodeDesignerAssetFilename(
                  assetId,
                  "Hero image.png"
                ),
                mediaType: "image/webp",
                type: "file",
                url: "https://temporary-eve-file.example/preview",
              },
            ],
            role: "user",
          },
        ],
      },
      0
    )

    expect(attachments).toEqual([
      expect.objectContaining({
        id: assetId,
        name: "Hero image.png",
        status: { type: "complete" },
      }),
    ])
    expect(attachments[0]?.content[0]).toMatchObject({
      image: `/api/assets/${assetId}/content?variant=thumbnail`,
      type: "image",
    })
  })

  it("ignores ordinary Eve file parts", () => {
    expect(
      getReplayedAttachments(
        {
          messages: [
            {
              id: "message-1",
              parts: [
                {
                  filename: "notes.pdf",
                  mediaType: "application/pdf",
                  type: "file",
                },
              ],
              role: "user",
            },
          ],
        },
        0
      )
    ).toEqual([])
  })
})

describe("Designer context usage", () => {
  it("does not double-count cached input tokens", () => {
    expect(
      toDesignerTokenUsage({
        cacheReadTokens: 600,
        inputTokens: 1_000,
        outputTokens: 250,
      })
    ).toEqual({
      cachedInputTokens: 600,
      inputTokens: 1_000,
      outputTokens: 250,
      totalTokens: 1_250,
    })
  })
})

import { DesignerDocumentErrorCode } from "@workspace/agent-contracts"
import { z } from "zod"

import { DocumentServiceError } from "./service"

export function documentErrorResponse(error: unknown) {
  if (error instanceof DocumentServiceError) {
    return Response.json(
      { error: { code: error.code, message: error.message } },
      { status: error.status }
    )
  }
  if (
    error instanceof z.ZodError &&
    error.issues.some(
      (issue) => issue.path[0] === "byteLength" && issue.code === "too_big"
    )
  ) {
    return Response.json(
      {
        error: {
          code: DesignerDocumentErrorCode.SnapshotTooLarge,
          message: "The document snapshot exceeds the 64 MiB limit.",
        },
      },
      { status: 413 }
    )
  }
  if (error instanceof SyntaxError || error instanceof z.ZodError) {
    return Response.json(
      {
        error: {
          code: DesignerDocumentErrorCode.InvalidRequest,
          message: "The request is invalid.",
        },
      },
      { status: 400 }
    )
  }
  console.error(
    JSON.stringify({
      event: "document.request.failed",
      resultClass: "exception",
    })
  )
  return Response.json(
    {
      error: {
        code: DesignerDocumentErrorCode.StorageUnavailable,
        message: "Document storage is temporarily unavailable.",
      },
    },
    { status: 503 }
  )
}

export async function parseJson<T>(
  request: Request,
  schema: z.ZodType<T>
): Promise<T> {
  return schema.parse(await request.json())
}

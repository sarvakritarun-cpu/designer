import { z } from "zod"

const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const DocumentRoomIdSchema = z.string().regex(UUID_V4_PATTERN)
const SignedStorageUrlSchema = z.url().refine((value) => {
  const url = new URL(value)
  return (
    url.protocol === "https:" ||
    (url.protocol === "http:" &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1"))
  )
})

export const MAX_DESIGNER_DOCUMENT_BYTES = 64 * 1024 * 1024

export const DesignerDocumentIdSchema = z
  .string()
  .regex(UUID_V4_PATTERN)
  .brand<"DesignerDocumentId">()

export const DesignerDocumentVersionIdSchema = z
  .string()
  .regex(UUID_V4_PATTERN)
  .brand<"DesignerDocumentVersionId">()

export const DesignerDocumentTitleSchema = z.string().trim().min(1).max(200)

export const DesignerDocumentViewStateSchema = z
  .object({
    activePageId: z.string().max(256),
    activePageIndex: z.number().int().nonnegative(),
    panX: z.number().finite(),
    panY: z.number().finite(),
    zoom: z.number().finite().min(0.02).max(256),
  })
  .strict()

export const DesignerDocumentSummarySchema = z
  .object({
    createdAt: z.iso.datetime(),
    deletedAt: z.iso.datetime().nullable(),
    id: DesignerDocumentIdSchema,
    revision: z.number().int().nonnegative(),
    roomId: DocumentRoomIdSchema,
    title: DesignerDocumentTitleSchema,
    updatedAt: z.iso.datetime(),
  })
  .strict()

export const DesignerDocumentDetailSchema =
  DesignerDocumentSummarySchema.extend({
    currentVersionId: DesignerDocumentVersionIdSchema.nullable(),
    viewState: DesignerDocumentViewStateSchema,
  }).strict()

export const DesignerDocumentListResponseSchema = z
  .object({
    documents: z.array(DesignerDocumentSummarySchema).max(50),
    nextCursor: z.string().min(1).nullable(),
  })
  .strict()

export const CreateDesignerDocumentRequestSchema = z
  .object({
    legacyFingerprint: z
      .string()
      .regex(/^[0-9a-f]{64}$/)
      .optional(),
    legacyRoomId: DocumentRoomIdSchema.optional(),
    title: DesignerDocumentTitleSchema.optional(),
  })
  .strict()

export const CreateDesignerDocumentResponseSchema = z
  .object({ document: DesignerDocumentDetailSchema })
  .strict()

export const UpdateDesignerDocumentRequestSchema = z
  .object({
    title: DesignerDocumentTitleSchema.optional(),
    viewState: DesignerDocumentViewStateSchema.optional(),
  })
  .strict()
  .refine((value) => value.title !== undefined || value.viewState !== undefined)

export const DesignerDocumentLeaseRequestSchema = z
  .object({
    action: z.enum(["acquire", "takeover"]).default("acquire"),
    clientId: z.string().regex(UUID_V4_PATTERN),
  })
  .strict()

export const DesignerDocumentLeaseCredentialSchema = z
  .object({
    clientId: z.string().regex(UUID_V4_PATTERN),
    leaseToken: z.string().min(32).max(256),
  })
  .strict()

export const DesignerDocumentLeaseResponseSchema = z
  .object({
    clientId: z.string().regex(UUID_V4_PATTERN),
    expiresAt: z.iso.datetime(),
    leaseToken: z.string().min(32).max(256),
  })
  .strict()

export const DesignerDocumentSha256Schema = z.string().regex(/^[0-9a-f]{64}$/)

export const DesignerDocumentCodecSchema = z.enum([
  "open-pencil-fig",
  "open-pencil-native-v1",
])

export const DesignerDocumentVersionSourceSchema = z.enum([
  "autosave",
  "checkpoint",
  "legacy_import",
  "migration",
  "restore",
])

export const CreateDesignerSaveIntentRequestSchema =
  DesignerDocumentLeaseCredentialSchema.extend({
    baseRevision: z.number().int().nonnegative(),
    byteLength: z.number().int().positive().max(MAX_DESIGNER_DOCUMENT_BYTES),
    clientSaveId: z.string().regex(UUID_V4_PATTERN),
    codec: DesignerDocumentCodecSchema,
    sha256: DesignerDocumentSha256Schema,
    source: DesignerDocumentVersionSourceSchema.exclude([
      "checkpoint",
      "restore",
    ]).default("autosave"),
  }).strict()

export const CommitDesignerDocumentVersionRequestSchema =
  DesignerDocumentLeaseCredentialSchema.extend({
    etag: z.string().min(1).max(512).optional(),
  }).strict()

export const CommitDesignerDocumentVersionResponseSchema = z
  .object({
    committedAt: z.iso.datetime(),
    documentId: DesignerDocumentIdSchema,
    revision: z.number().int().positive(),
    versionId: DesignerDocumentVersionIdSchema,
  })
  .strict()

export const CreateDesignerSaveIntentResponseSchema = z.discriminatedUnion(
  "status",
  [
    z
      .object({
        expiresAt: z.iso.datetime(),
        headers: z.record(z.string(), z.string()),
        status: z.literal("upload_required"),
        uploadUrl: SignedStorageUrlSchema,
        versionId: DesignerDocumentVersionIdSchema,
      })
      .strict(),
    z
      .object({
        result: CommitDesignerDocumentVersionResponseSchema,
        status: z.literal("committed"),
      })
      .strict(),
  ]
)

export const DesignerDocumentVersionSummarySchema = z
  .object({
    byteLength: z.number().int().positive(),
    codec: DesignerDocumentCodecSchema,
    committedAt: z.iso.datetime(),
    id: DesignerDocumentVersionIdSchema,
    revision: z.number().int().positive(),
    sha256: DesignerDocumentSha256Schema,
    source: DesignerDocumentVersionSourceSchema,
  })
  .strict()

export const DesignerDocumentVersionListResponseSchema = z
  .object({
    versions: z.array(DesignerDocumentVersionSummarySchema).max(500),
  })
  .strict()

export const RestoreDesignerDocumentVersionRequestSchema =
  DesignerDocumentLeaseCredentialSchema.extend({
    baseRevision: z.number().int().nonnegative(),
  }).strict()

export const DesignerDocumentDownloadIntentResponseSchema = z
  .object({
    byteLength: z.number().int().positive(),
    codec: DesignerDocumentCodecSchema,
    downloadUrl: SignedStorageUrlSchema,
    expiresAt: z.iso.datetime(),
    sha256: DesignerDocumentSha256Schema,
    versionId: DesignerDocumentVersionIdSchema,
  })
  .strict()

export const DesignerDocumentErrorCode = {
  InvalidRequest: "INVALID_REQUEST",
  LeaseConflict: "LEASE_CONFLICT",
  LeaseLost: "LEASE_LOST",
  NotFound: "NOT_FOUND",
  RevisionConflict: "REVISION_CONFLICT",
  SnapshotTooLarge: "SNAPSHOT_TOO_LARGE",
  StorageUnavailable: "STORAGE_UNAVAILABLE",
  Unauthenticated: "UNAUTHENTICATED",
  UploadExpired: "UPLOAD_EXPIRED",
} as const

export const DesignerDocumentApiErrorSchema = z
  .object({
    error: z
      .object({
        code: z.enum(DesignerDocumentErrorCode),
        message: z.string().min(1),
      })
      .strict(),
  })
  .strict()

export type DesignerDocumentId = z.infer<typeof DesignerDocumentIdSchema>
export type DesignerDocumentCodec = z.infer<typeof DesignerDocumentCodecSchema>
export type DesignerDocumentVersionSource = z.infer<
  typeof DesignerDocumentVersionSourceSchema
>
export type DesignerDocumentVersionId = z.infer<
  typeof DesignerDocumentVersionIdSchema
>
export type DesignerDocumentViewState = z.infer<
  typeof DesignerDocumentViewStateSchema
>
export type DesignerDocumentSummary = z.infer<
  typeof DesignerDocumentSummarySchema
>
export type DesignerDocumentDetail = z.infer<
  typeof DesignerDocumentDetailSchema
>
export type DesignerDocumentLeaseCredential = z.infer<
  typeof DesignerDocumentLeaseCredentialSchema
>
export type CreateDesignerSaveIntentRequest = z.infer<
  typeof CreateDesignerSaveIntentRequestSchema
>

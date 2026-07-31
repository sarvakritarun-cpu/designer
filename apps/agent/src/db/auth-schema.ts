import { relations } from "drizzle-orm"
import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  primaryKey,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core"

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("emailVerified").notNull().default(false),
  image: text("image"),
  role: text("role").notNull().default("user"),
  banned: boolean("banned").notNull().default(false),
  banReason: text("banReason"),
  banExpires: timestamp("banExpires", { mode: "date" }),
  createdAt: timestamp("createdAt", { mode: "date" }).notNull().defaultNow(),
  updatedAt: timestamp("updatedAt", { mode: "date" }).notNull().defaultNow(),
})

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expiresAt", { mode: "date" }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("createdAt", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updatedAt", { mode: "date" }).notNull().defaultNow(),
    ipAddress: text("ipAddress"),
    userAgent: text("userAgent"),
    impersonatedBy: text("impersonatedBy"),
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (table) => [index("session_userId_idx").on(table.userId)]
)

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("accountId").notNull(),
    providerId: text("providerId").notNull(),
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("accessToken"),
    refreshToken: text("refreshToken"),
    idToken: text("idToken"),
    accessTokenExpiresAt: timestamp("accessTokenExpiresAt", { mode: "date" }),
    refreshTokenExpiresAt: timestamp("refreshTokenExpiresAt", { mode: "date" }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("createdAt", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updatedAt", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [index("account_userId_idx").on(table.userId)]
)

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expiresAt", { mode: "date" }).notNull(),
    createdAt: timestamp("createdAt", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updatedAt", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [index("verification_identifier_idx").on(table.identifier)]
)

export const jwks = pgTable("jwks", {
  id: text("id").primaryKey(),
  publicKey: text("publicKey").notNull(),
  privateKey: text("privateKey").notNull(),
  createdAt: timestamp("createdAt", { mode: "date" }).notNull(),
  expiresAt: timestamp("expiresAt", { mode: "date" }),
})

export const oauthClient = pgTable(
  "oauthClient",
  {
    id: text("id").primaryKey(),
    clientId: text("clientId").notNull().unique(),
    clientSecret: text("clientSecret"),
    disabled: boolean("disabled").default(false),
    skipConsent: boolean("skipConsent"),
    enableEndSession: boolean("enableEndSession"),
    subjectType: text("subjectType"),
    scopes: text("scopes").array(),
    userId: text("userId").references(() => user.id, {
      onDelete: "cascade",
    }),
    createdAt: timestamp("createdAt", { mode: "date" }),
    updatedAt: timestamp("updatedAt", { mode: "date" }),
    name: text("name"),
    uri: text("uri"),
    icon: text("icon"),
    contacts: text("contacts").array(),
    tos: text("tos"),
    policy: text("policy"),
    softwareId: text("softwareId"),
    softwareVersion: text("softwareVersion"),
    softwareStatement: text("softwareStatement"),
    redirectUris: text("redirectUris").array().notNull(),
    postLogoutRedirectUris: text("postLogoutRedirectUris").array(),
    tokenEndpointAuthMethod: text("tokenEndpointAuthMethod"),
    grantTypes: text("grantTypes").array(),
    responseTypes: text("responseTypes").array(),
    public: boolean("public"),
    type: text("type"),
    requirePKCE: boolean("requirePKCE"),
    referenceId: text("referenceId"),
    metadata: jsonb("metadata"),
  },
  (table) => [index("oauthClient_userId_idx").on(table.userId)]
)

export const oauthRefreshToken = pgTable(
  "oauthRefreshToken",
  {
    id: text("id").primaryKey(),
    token: text("token").notNull().unique(),
    clientId: text("clientId")
      .notNull()
      .references(() => oauthClient.clientId, { onDelete: "cascade" }),
    sessionId: text("sessionId").references(() => session.id, {
      onDelete: "set null",
    }),
    userId: text("userId")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    referenceId: text("referenceId"),
    expiresAt: timestamp("expiresAt", { mode: "date" }),
    createdAt: timestamp("createdAt", { mode: "date" }),
    revoked: timestamp("revoked", { mode: "date" }),
    authTime: timestamp("authTime", { mode: "date" }),
    scopes: text("scopes").array().notNull(),
  },
  (table) => [
    index("oauthRefreshToken_clientId_idx").on(table.clientId),
    index("oauthRefreshToken_sessionId_idx").on(table.sessionId),
    index("oauthRefreshToken_userId_idx").on(table.userId),
  ]
)

export const oauthAccessToken = pgTable(
  "oauthAccessToken",
  {
    id: text("id").primaryKey(),
    token: text("token").unique(),
    clientId: text("clientId")
      .notNull()
      .references(() => oauthClient.clientId, { onDelete: "cascade" }),
    sessionId: text("sessionId").references(() => session.id, {
      onDelete: "set null",
    }),
    userId: text("userId").references(() => user.id, {
      onDelete: "cascade",
    }),
    referenceId: text("referenceId"),
    refreshId: text("refreshId").references(() => oauthRefreshToken.id, {
      onDelete: "cascade",
    }),
    expiresAt: timestamp("expiresAt", { mode: "date" }),
    createdAt: timestamp("createdAt", { mode: "date" }),
    scopes: text("scopes").array().notNull(),
  },
  (table) => [
    index("oauthAccessToken_clientId_idx").on(table.clientId),
    index("oauthAccessToken_sessionId_idx").on(table.sessionId),
    index("oauthAccessToken_userId_idx").on(table.userId),
    index("oauthAccessToken_refreshId_idx").on(table.refreshId),
  ]
)

export const oauthConsent = pgTable(
  "oauthConsent",
  {
    id: text("id").primaryKey(),
    clientId: text("clientId")
      .notNull()
      .references(() => oauthClient.clientId, { onDelete: "cascade" }),
    userId: text("userId").references(() => user.id, {
      onDelete: "cascade",
    }),
    referenceId: text("referenceId"),
    scopes: text("scopes").array().notNull(),
    createdAt: timestamp("createdAt", { mode: "date" }),
    updatedAt: timestamp("updatedAt", { mode: "date" }),
  },
  (table) => [
    index("oauthConsent_clientId_idx").on(table.clientId),
    index("oauthConsent_userId_idx").on(table.userId),
  ]
)

export const rateLimit = pgTable("rateLimit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("lastRequest", { mode: "number" }).notNull(),
})

export const adminImpersonationAudit = pgTable(
  "admin_impersonation_audit",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    adminUserId: text("admin_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    adminUserEmail: text("admin_user_email").notNull(),
    targetUserId: text("target_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    targetUserEmail: text("target_user_email").notNull(),
    reason: text("reason").notNull(),
    status: text("status").notNull().default("attempted"),
    impersonationSessionId: text("impersonation_session_id"),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    failureMessage: text("failure_message"),
    createdAt: timestamp("created_at", {
      mode: "date",
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
    startedAt: timestamp("started_at", {
      mode: "date",
      withTimezone: true,
    }),
    stoppedAt: timestamp("stopped_at", {
      mode: "date",
      withTimezone: true,
    }),
    updatedAt: timestamp("updated_at", {
      mode: "date",
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("admin_impersonation_audit_admin_created_idx").on(
      table.adminUserId,
      table.createdAt
    ),
    index("admin_impersonation_audit_target_created_idx").on(
      table.targetUserId,
      table.createdAt
    ),
    index("admin_impersonation_audit_session_idx").on(
      table.impersonationSessionId
    ),
    index("admin_impersonation_audit_status_idx").on(table.status),
  ]
)

export const designerBridgeProfile = pgTable(
  "designer_bridge_profile",
  {
    ownerId: text("owner_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    roomId: uuid("room_id").notNull().defaultRandom(),
    createdAt: timestamp("created_at", {
      mode: "date",
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", {
      mode: "date",
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("designer_bridge_profile_room_uidx").on(table.roomId)]
)

export const agentBridgeSession = pgTable(
  "agent_bridge_session",
  {
    sessionId: text("session_id").primaryKey(),
    ownerId: text("owner_id").references(() => user.id, {
      onDelete: "cascade",
    }),
    clientName: text("client_name").notNull(),
    protocolVersion: text("protocol_version").notNull(),
    status: text("status").notNull(),
    activeSlot: integer("active_slot"),
    generation: integer("generation").notNull().default(1),
    connectedAt: timestamp("connected_at", { mode: "date" }).notNull(),
    lastSeenAt: timestamp("last_seen_at", { mode: "date" }).notNull(),
    heartbeatDeadline: timestamp("heartbeat_deadline", {
      mode: "date",
    }).notNull(),
    streamLeaseId: text("stream_lease_id"),
    streamLeaseExpiresAt: timestamp("stream_lease_expires_at", {
      mode: "date",
    }),
    replacedAt: timestamp("replaced_at", { mode: "date" }),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("agent_bridge_session_active_slot_uidx").on(table.activeSlot),
    index("agent_bridge_session_owner_idx").on(table.ownerId),
    index("agent_bridge_session_heartbeat_idx").on(table.heartbeatDeadline),
  ]
)

export const agentBridgeRequest = pgTable(
  "agent_bridge_request",
  {
    requestId: text("request_id").primaryKey(),
    sessionId: text("session_id")
      .notNull()
      .references(() => agentBridgeSession.sessionId, { onDelete: "cascade" }),
    method: text("method").notNull(),
    params: jsonb("params"),
    state: text("state").notNull(),
    response: jsonb("response"),
    deliveryAttempts: integer("delivery_attempts").notNull().default(0),
    createdAt: timestamp("created_at", { mode: "date" }).notNull().defaultNow(),
    deliveredAt: timestamp("delivered_at", { mode: "date" }),
    completedAt: timestamp("completed_at", { mode: "date" }),
    expiresAt: timestamp("expires_at", { mode: "date" }).notNull(),
  },
  (table) => [
    index("agent_bridge_request_pending_idx").on(
      table.sessionId,
      table.state,
      table.createdAt
    ),
    index("agent_bridge_request_expiry_idx").on(table.expiresAt),
  ]
)

export const agentMcpRateLimit = pgTable(
  "agent_mcp_rate_limit",
  {
    clientKey: text("client_key").notNull(),
    bucketStart: timestamp("bucket_start", { mode: "date" }).notNull(),
    protocolRequests: integer("protocol_requests").notNull().default(0),
    toolCalls: integer("tool_calls").notNull().default(0),
    updatedAt: timestamp("updated_at", { mode: "date" }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.clientKey, table.bucketStart] }),
    index("agent_mcp_rate_limit_updated_idx").on(table.updatedAt),
  ]
)

export const designerDocument = pgTable(
  "designer_document",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull().default("Untitled"),
    roomId: uuid("room_id").notNull().defaultRandom(),
    currentVersionId: uuid("current_version_id"),
    revision: bigint("revision", { mode: "number" }).notNull().default(0),
    viewState: jsonb("view_state")
      .$type<{
        activePageId: string
        activePageIndex: number
        panX: number
        panY: number
        zoom: number
      }>()
      .notNull()
      .default({
        activePageId: "",
        activePageIndex: 0,
        panX: 0,
        panY: 0,
        zoom: 1,
      }),
    createdAt: timestamp("created_at", {
      mode: "date",
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", {
      mode: "date",
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp("deleted_at", {
      mode: "date",
      withTimezone: true,
    }),
  },
  (table) => [
    uniqueIndex("designer_document_room_uidx").on(table.roomId),
    index("designer_document_owner_updated_idx").on(
      table.ownerId,
      table.updatedAt
    ),
    index("designer_document_deleted_idx").on(table.deletedAt),
  ]
)

export const designerDocumentVersion = pgTable(
  "designer_document_version",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => designerDocument.id, { onDelete: "cascade" }),
    revision: bigint("revision", { mode: "number" }),
    clientSaveId: uuid("client_save_id").notNull(),
    baseRevision: bigint("base_revision", { mode: "number" }).notNull(),
    status: text("status").notNull(),
    r2Key: text("r2_key").notNull(),
    byteLength: bigint("byte_length", { mode: "number" }).notNull(),
    sha256: text("sha256").notNull(),
    etag: text("etag"),
    codec: text("codec").notNull(),
    source: text("source").notNull(),
    createdAt: timestamp("created_at", {
      mode: "date",
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
    committedAt: timestamp("committed_at", {
      mode: "date",
      withTimezone: true,
    }),
  },
  (table) => [
    uniqueIndex("designer_document_version_client_uidx").on(
      table.documentId,
      table.clientSaveId
    ),
    uniqueIndex("designer_document_version_revision_uidx").on(
      table.documentId,
      table.revision
    ),
    uniqueIndex("designer_document_version_r2_key_uidx").on(table.r2Key),
    index("designer_document_version_status_created_idx").on(
      table.status,
      table.createdAt
    ),
  ]
)

export const designerDocumentEditLease = pgTable(
  "designer_document_edit_lease",
  {
    documentId: uuid("document_id")
      .primaryKey()
      .references(() => designerDocument.id, { onDelete: "cascade" }),
    clientId: uuid("client_id").notNull(),
    tokenHash: text("token_hash").notNull(),
    acquiredAt: timestamp("acquired_at", {
      mode: "date",
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
    heartbeatAt: timestamp("heartbeat_at", {
      mode: "date",
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp("expires_at", {
      mode: "date",
      withTimezone: true,
    }).notNull(),
  },
  (table) => [index("designer_document_lease_expiry_idx").on(table.expiresAt)]
)

export const designerDocumentImport = pgTable(
  "designer_document_import",
  {
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    fingerprint: text("fingerprint").notNull(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => designerDocument.id, { onDelete: "cascade" }),
    importedAt: timestamp("imported_at", {
      mode: "date",
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.ownerId, table.fingerprint] }),
    uniqueIndex("designer_document_import_document_uidx").on(table.documentId),
  ]
)

export const designerAsset = pgTable(
  "designer_asset",
  {
    id: text("id").primaryKey(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    status: text("status").notNull(),
    name: text("name").notNull(),
    contentType: text("content_type"),
    byteLength: bigint("byte_length", { mode: "number" }),
    width: integer("width"),
    height: integer("height"),
    pathCount: integer("path_count"),
    quarantineKey: text("quarantine_key"),
    contentKey: text("content_key"),
    thumbnailKey: text("thumbnail_key"),
    source: jsonb("source").$type<Record<string, unknown>>(),
    createdAt: timestamp("created_at", {
      mode: "date",
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", {
      mode: "date",
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp("deleted_at", {
      mode: "date",
      withTimezone: true,
    }),
  },
  (table) => [
    index("designer_asset_owner_created_idx").on(
      table.ownerId,
      table.createdAt
    ),
    index("designer_asset_status_updated_idx").on(
      table.status,
      table.updatedAt
    ),
  ]
)

export const userRelations = relations(user, ({ many }) => ({
  adminImpersonationAudits: many(adminImpersonationAudit, {
    relationName: "adminImpersonationAudits",
  }),
  adminImpersonationTargets: many(adminImpersonationAudit, {
    relationName: "adminImpersonationTargets",
  }),
  accounts: many(account),
  assets: many(designerAsset),
  documents: many(designerDocument),
  oauthAccessTokens: many(oauthAccessToken),
  oauthClients: many(oauthClient),
  oauthConsents: many(oauthConsent),
  oauthRefreshTokens: many(oauthRefreshToken),
  sessions: many(session),
}))

export const adminImpersonationAuditRelations = relations(
  adminImpersonationAudit,
  ({ one }) => ({
    adminUser: one(user, {
      fields: [adminImpersonationAudit.adminUserId],
      references: [user.id],
      relationName: "adminImpersonationAudits",
    }),
    targetUser: one(user, {
      fields: [adminImpersonationAudit.targetUserId],
      references: [user.id],
      relationName: "adminImpersonationTargets",
    }),
  })
)

export const sessionRelations = relations(session, ({ many, one }) => ({
  oauthAccessTokens: many(oauthAccessToken),
  oauthRefreshTokens: many(oauthRefreshToken),
  user: one(user, {
    fields: [session.userId],
    references: [user.id],
  }),
}))

export const oauthClientRelations = relations(oauthClient, ({ many, one }) => ({
  oauthAccessTokens: many(oauthAccessToken),
  oauthConsents: many(oauthConsent),
  oauthRefreshTokens: many(oauthRefreshToken),
  user: one(user, {
    fields: [oauthClient.userId],
    references: [user.id],
  }),
}))

export const oauthRefreshTokenRelations = relations(
  oauthRefreshToken,
  ({ many, one }) => ({
    oauthAccessTokens: many(oauthAccessToken),
    oauthClient: one(oauthClient, {
      fields: [oauthRefreshToken.clientId],
      references: [oauthClient.clientId],
    }),
    session: one(session, {
      fields: [oauthRefreshToken.sessionId],
      references: [session.id],
    }),
    user: one(user, {
      fields: [oauthRefreshToken.userId],
      references: [user.id],
    }),
  })
)

export const oauthAccessTokenRelations = relations(
  oauthAccessToken,
  ({ one }) => ({
    oauthClient: one(oauthClient, {
      fields: [oauthAccessToken.clientId],
      references: [oauthClient.clientId],
    }),
    oauthRefreshToken: one(oauthRefreshToken, {
      fields: [oauthAccessToken.refreshId],
      references: [oauthRefreshToken.id],
    }),
    session: one(session, {
      fields: [oauthAccessToken.sessionId],
      references: [session.id],
    }),
    user: one(user, {
      fields: [oauthAccessToken.userId],
      references: [user.id],
    }),
  })
)

export const oauthConsentRelations = relations(oauthConsent, ({ one }) => ({
  oauthClient: one(oauthClient, {
    fields: [oauthConsent.clientId],
    references: [oauthClient.clientId],
  }),
  user: one(user, {
    fields: [oauthConsent.userId],
    references: [user.id],
  }),
}))

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, {
    fields: [account.userId],
    references: [user.id],
  }),
}))

export const designerDocumentRelations = relations(
  designerDocument,
  ({ many, one }) => ({
    owner: one(user, {
      fields: [designerDocument.ownerId],
      references: [user.id],
    }),
    versions: many(designerDocumentVersion),
  })
)

export const designerDocumentVersionRelations = relations(
  designerDocumentVersion,
  ({ one }) => ({
    document: one(designerDocument, {
      fields: [designerDocumentVersion.documentId],
      references: [designerDocument.id],
    }),
  })
)

export const designerAssetRelations = relations(designerAsset, ({ one }) => ({
  owner: one(user, {
    fields: [designerAsset.ownerId],
    references: [user.id],
  }),
}))

export const schema = {
  account,
  agentBridgeRequest,
  agentBridgeSession,
  agentMcpRateLimit,
  designerAsset,
  designerBridgeProfile,
  designerDocument,
  designerDocumentEditLease,
  designerDocumentImport,
  designerDocumentVersion,
  jwks,
  oauthAccessToken,
  oauthClient,
  oauthConsent,
  oauthRefreshToken,
  rateLimit,
  session,
  user,
  verification,
}

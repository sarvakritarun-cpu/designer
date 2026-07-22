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
} from "drizzle-orm/pg-core"

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("emailVerified").notNull().default(false),
  image: text("image"),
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

export const rateLimit = pgTable("rateLimit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("lastRequest", { mode: "number" }).notNull(),
})

export const agentBridgeSession = pgTable(
  "agent_bridge_session",
  {
    sessionId: text("session_id").primaryKey(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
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

export const userRelations = relations(user, ({ many }) => ({
  accounts: many(account),
  sessions: many(session),
}))

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, {
    fields: [session.userId],
    references: [user.id],
  }),
}))

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, {
    fields: [account.userId],
    references: [user.id],
  }),
}))

export const schema = {
  account,
  agentBridgeRequest,
  agentBridgeSession,
  agentMcpRateLimit,
  rateLimit,
  session,
  user,
  verification,
}

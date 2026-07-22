import { drizzle } from "drizzle-orm/postgres-js"
import postgres from "postgres"

import { schema } from "./auth-schema"

const DEFAULT_DEVELOPMENT_DATABASE_URL =
  "postgres://postgres:postgres@127.0.0.1:5432/designer"

export function getDatabaseUrl(env: NodeJS.ProcessEnv = process.env) {
  const configured = env.DATABASE_URL?.trim()
  if (configured) return configured

  return DEFAULT_DEVELOPMENT_DATABASE_URL
}

const client = postgres(getDatabaseUrl(), {
  max: 10,
  prepare: false,
})

export const dbClient = client
export const db = drizzle(client, { schema })

export function getDirectDatabaseUrl(env: NodeJS.ProcessEnv = process.env) {
  const configured =
    env.DATABASE_DIRECT_URL?.trim() || env.DATABASE_URL_UNPOOLED?.trim()
  if (configured) return configured
  if (env.NODE_ENV === "production") {
    throw new Error(
      "DATABASE_DIRECT_URL or DATABASE_URL_UNPOOLED is required in production."
    )
  }
  return getDatabaseUrl(env)
}

export const directDbClient = postgres(getDirectDatabaseUrl(), {
  idle_timeout: 30,
  max: 5,
  prepare: false,
})

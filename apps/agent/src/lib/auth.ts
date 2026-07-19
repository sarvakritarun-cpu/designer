import { betterAuth } from "better-auth"
import { drizzleAdapter } from "@better-auth/drizzle-adapter"
import { nextCookies } from "better-auth/next-js"

import { db } from "@/db/client"
import { schema } from "@/db/auth-schema"

import {
  assertProductionAuthEnv,
  getAuthBaseUrl,
  getAuthSecret,
  getAuthTrustedOrigins,
  getGoogleClientId,
  getGoogleClientSecret,
} from "./auth-env"
import { authEmailHtml, sendAuthEmail } from "./auth-email"

assertProductionAuthEnv()

export const auth = betterAuth({
  account: {
    encryptOAuthTokens: true,
  },
  baseURL: getAuthBaseUrl(),
  database: drizzleAdapter(db, {
    camelCase: true,
    provider: "pg",
    schema,
    transaction: true,
  }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ url, user }) => {
      await sendAuthEmail({
        html: authEmailHtml({
          body: "Reset your Sarvakrit Designer password.",
          cta: "Reset password",
          url,
        }),
        subject: "Reset your Sarvakrit Designer password",
        text: `Reset your Sarvakrit Designer password: ${url}`,
        to: user.email,
      })
    },
  },
  emailVerification: {
    autoSignInAfterVerification: true,
    sendOnSignUp: true,
    sendVerificationEmail: async ({ url, user }) => {
      await sendAuthEmail({
        html: authEmailHtml({
          body: "Verify your email address to start using Sarvakrit Designer.",
          cta: "Verify email",
          url,
        }),
        subject: "Verify your Sarvakrit Designer email",
        text: `Verify your Sarvakrit Designer email: ${url}`,
        to: user.email,
      })
    },
  },
  plugins: [nextCookies()],
  rateLimit: {
    enabled: true,
    storage: "database",
  },
  secret: getAuthSecret(),
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60,
    },
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
  },
  socialProviders: {
    google: {
      clientId: getGoogleClientId(),
      clientSecret: getGoogleClientSecret(),
      prompt: "select_account",
    },
  },
  trustedOrigins: getAuthTrustedOrigins(),
})

export type AuthSession = typeof auth.$Infer.Session

import { betterAuth } from "better-auth"
import { drizzleAdapter } from "@better-auth/drizzle-adapter"
import { oauthProvider } from "@better-auth/oauth-provider"
import { nextCookies } from "better-auth/next-js"
import { admin, jwt } from "better-auth/plugins"

import { db } from "@/db/client"
import { schema } from "@/db/auth-schema"

import {
  assertProductionAuthEnv,
  getAuthBaseUrl,
  getAuthSecret,
  getAuthTrustedOrigins,
  getBetterAuthAdminUserIds,
  getGoogleClientId,
  getGoogleClientSecret,
  getMcpPublicUrl,
} from "./auth-env"
import { adminAccessControl, adminRoles } from "./auth-admin-access"
import { authEmailHtml, sendAuthEmail } from "./auth-email"

assertProductionAuthEnv()

export const auth = betterAuth({
  account: {
    encryptOAuthTokens: true,
  },
  baseURL: getAuthBaseUrl(),
  disabledPaths: ["/token"],
  database: drizzleAdapter(db, {
    camelCase: true,
    provider: "pg",
    schema,
    transaction: true,
  }),
  emailAndPassword: {
    customSyntheticUser: ({ additionalFields, coreFields, id }) => ({
      ...coreFields,
      role: "user",
      banned: false,
      banReason: null,
      banExpires: null,
      ...additionalFields,
      id,
    }),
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
  plugins: [
    admin({
      ac: adminAccessControl,
      adminUserIds: getBetterAuthAdminUserIds(),
      defaultRole: "user",
      roles: adminRoles,
    }),
    jwt({
      disableSettingJwtHeader: true,
    }),
    oauthProvider({
      accessTokenExpiresIn: 60 * 60,
      allowDynamicClientRegistration: true,
      allowPublicClientPrelogin: true,
      allowUnauthenticatedClientRegistration: true,
      clientRegistrationAllowedScopes: [
        "openid",
        "offline_access",
        "designer:read",
        "designer:write",
      ],
      clientRegistrationDefaultScopes: [
        "openid",
        "offline_access",
        "designer:read",
        "designer:write",
      ],
      consentPage: "/oauth/consent",
      grantTypes: ["authorization_code", "refresh_token"],
      loginPage: "/sign-in",
      refreshTokenExpiresIn: 60 * 60 * 24 * 30,
      scopeExpirations: {
        "designer:write": "15m",
      },
      silenceWarnings: {
        oauthAuthServerConfig: true,
      },
      scopes: ["openid", "offline_access", "designer:read", "designer:write"],
      validAudiences: [getMcpPublicUrl()],
    }),
    nextCookies(),
  ],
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

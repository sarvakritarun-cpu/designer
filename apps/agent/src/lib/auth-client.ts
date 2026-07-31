"use client"

import { oauthProviderClient } from "@better-auth/oauth-provider/client"
import { adminClient } from "better-auth/client/plugins"
import { createAuthClient } from "better-auth/react"

import { adminAccessControl, adminRoles } from "./auth-admin-access"

export const authClient = createAuthClient({
  plugins: [
    adminClient({
      ac: adminAccessControl,
      roles: adminRoles,
    }),
    oauthProviderClient(),
  ],
})

export const { signIn, signOut, signUp, useSession } = authClient

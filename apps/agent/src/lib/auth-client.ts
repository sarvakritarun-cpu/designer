"use client"

import { oauthProviderClient } from "@better-auth/oauth-provider/client"
import { createAuthClient } from "better-auth/react"

export const authClient = createAuthClient({
  plugins: [oauthProviderClient()],
})

export const { signIn, signOut, signUp, useSession } = authClient

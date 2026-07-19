"use client"

import { createContext, useContext } from "react"

import type { AuthenticatedDesignerUser } from "./auth-types"

const AuthenticatedUserContext =
  createContext<AuthenticatedDesignerUser | null>(null)

export function AuthenticatedUserProvider({
  children,
  user,
}: {
  children: React.ReactNode
  user: AuthenticatedDesignerUser
}) {
  return (
    <AuthenticatedUserContext.Provider value={user}>
      {children}
    </AuthenticatedUserContext.Provider>
  )
}

export function useAuthenticatedUser() {
  const user = useContext(AuthenticatedUserContext)
  if (!user) {
    throw new Error("Authenticated user context is missing.")
  }

  return user
}

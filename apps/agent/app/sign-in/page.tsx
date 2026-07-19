import { redirect } from "next/navigation"

import { AuthShell } from "@/auth/AuthShell"
import { SignInForm } from "@/auth/AuthForms"
import { getSessionOrNull } from "@/lib/auth-server"
import { isGoogleAuthConfigured } from "@/lib/auth-env"

export default async function SignInPage() {
  const session = await getSessionOrNull()
  if (session) redirect("/")

  return (
    <AuthShell
      subtitle="Sign in to open your AI canvas editor."
      title="Welcome back"
    >
      <SignInForm googleEnabled={isGoogleAuthConfigured()} />
    </AuthShell>
  )
}

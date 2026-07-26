import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { AuthShell } from "@/auth/AuthShell"
import { SignInForm } from "@/auth/AuthForms"
import { getSessionOrNull } from "@/lib/auth-server"
import { isGoogleAuthConfigured } from "@/lib/auth-env"

export const metadata: Metadata = {
  title: "Sign in | Sarvakrit Designer",
  robots: { follow: false, index: false },
}

export default async function SignInPage() {
  const session = await getSessionOrNull()
  if (session) redirect("/design")

  return (
    <AuthShell
      subtitle="Sign in to open your AI canvas editor."
      title="Welcome back"
    >
      <SignInForm googleEnabled={isGoogleAuthConfigured()} />
    </AuthShell>
  )
}

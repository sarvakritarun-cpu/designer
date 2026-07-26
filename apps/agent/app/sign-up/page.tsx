import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { AuthShell } from "@/auth/AuthShell"
import { SignUpForm } from "@/auth/AuthForms"
import { isGoogleAuthConfigured } from "@/lib/auth-env"
import { getSessionOrNull } from "@/lib/auth-server"

export const metadata: Metadata = {
  title: "Create account | Sarvakrit Designer",
  robots: { follow: false, index: false },
}

export default async function SignUpPage() {
  const session = await getSessionOrNull()
  if (session) redirect("/design")

  return (
    <AuthShell
      subtitle="Create an account, verify your email, and start designing."
      title="Create your account"
    >
      <SignUpForm googleEnabled={isGoogleAuthConfigured()} />
    </AuthShell>
  )
}

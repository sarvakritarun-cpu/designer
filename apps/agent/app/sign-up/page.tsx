import { redirect } from "next/navigation"

import { AuthShell } from "@/auth/AuthShell"
import { SignUpForm } from "@/auth/AuthForms"
import { isGoogleAuthConfigured } from "@/lib/auth-env"
import { getSessionOrNull } from "@/lib/auth-server"

export default async function SignUpPage() {
  const session = await getSessionOrNull()
  if (session) redirect("/")

  return (
    <AuthShell
      subtitle="Create an account, verify your email, and start designing."
      title="Create your account"
    >
      <SignUpForm googleEnabled={isGoogleAuthConfigured()} />
    </AuthShell>
  )
}

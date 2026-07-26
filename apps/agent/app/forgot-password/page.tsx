import type { Metadata } from "next"

import { AuthShell } from "@/auth/AuthShell"
import { ForgotPasswordForm } from "@/auth/AuthForms"

export const metadata: Metadata = {
  title: "Reset access | Sarvakrit Designer",
  robots: { follow: false, index: false },
}

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      subtitle="Enter your email and we will send password reset instructions."
      title="Reset access"
    >
      <ForgotPasswordForm />
    </AuthShell>
  )
}

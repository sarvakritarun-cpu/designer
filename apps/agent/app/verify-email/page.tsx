import type { Metadata } from "next"

import { VerifyEmailStatus } from "@/auth/AuthForms"
import { AuthShell } from "@/auth/AuthShell"

export const metadata: Metadata = {
  title: "Verify email | Sarvakrit Designer",
  robots: { follow: false, index: false },
}

export default function VerifyEmailPage() {
  return (
    <AuthShell
      subtitle="Open the verification link we sent to your inbox."
      title="Check your email"
    >
      <VerifyEmailStatus />
    </AuthShell>
  )
}

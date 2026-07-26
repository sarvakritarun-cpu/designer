import type { Metadata } from "next"

import { AuthShell } from "@/auth/AuthShell"
import { ResetPasswordForm } from "@/auth/AuthForms"

export const metadata: Metadata = {
  title: "Set a new password | Sarvakrit Designer",
  robots: { follow: false, index: false },
}

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>
}) {
  const token = (await searchParams).token ?? null

  return (
    <AuthShell
      subtitle="Choose a new password for your Sarvakrit Designer account."
      title="Set a new password"
    >
      <ResetPasswordForm token={token} />
    </AuthShell>
  )
}

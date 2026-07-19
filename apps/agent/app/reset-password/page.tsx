import { AuthShell } from "@/auth/AuthShell"
import { ResetPasswordForm } from "@/auth/AuthForms"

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

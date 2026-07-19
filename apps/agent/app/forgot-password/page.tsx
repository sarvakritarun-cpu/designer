import { AuthShell } from "@/auth/AuthShell"
import { ForgotPasswordForm } from "@/auth/AuthForms"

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

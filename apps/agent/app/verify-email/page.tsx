import Link from "next/link"

import { AuthShell } from "@/auth/AuthShell"

export default function VerifyEmailPage() {
  return (
    <AuthShell
      subtitle="Open the verification link we sent to your inbox."
      title="Check your email"
    >
      <Link
        className="text-ui-control text-editor-text-muted hover:text-editor-text"
        href="/sign-in"
      >
        Back to sign in
      </Link>
    </AuthShell>
  )
}

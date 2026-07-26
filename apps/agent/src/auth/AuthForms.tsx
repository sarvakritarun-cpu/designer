"use client"

import { useMemo, useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { LogIn, Mail, RotateCcw } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"

import { authClient } from "@/lib/auth-client"

function FormMessage({
  message,
  tone = "neutral",
}: {
  message: string | null
  tone?: "neutral" | "error" | "success"
}) {
  if (!message) return null

  return (
    <p
      className={
        tone === "error"
          ? "text-ui-control leading-5 text-destructive"
          : tone === "success"
            ? "text-ui-control leading-5 text-primary"
            : "text-ui-control leading-5 text-editor-text-muted"
      }
    >
      {message}
    </p>
  )
}

function callbackPath(value: string | null) {
  if (!value?.startsWith("/")) return "/design"
  if (value.startsWith("//")) return "/design"
  return value
}

export function SignInForm({ googleEnabled }: { googleEnabled: boolean }) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const callbackURL = useMemo(
    () => callbackPath(searchParams.get("callbackURL")),
    [searchParams]
  )
  const [message, setMessage] = useState<string | null>(null)
  const [messageTone, setMessageTone] = useState<"neutral" | "error">("neutral")
  const [pending, setPending] = useState(false)

  async function handleEmailSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setMessage(null)

    const form = new FormData(event.currentTarget)
    const email = String(form.get("email") ?? "")
    const password = String(form.get("password") ?? "")

    const result = await authClient.signIn.email({
      callbackURL,
      email,
      password,
    })
    setPending(false)

    if (result.error) {
      setMessageTone("error")
      setMessage(
        result.error.status === 403
          ? "Verify your email address before signing in."
          : (result.error.message ?? "Could not sign in.")
      )
      return
    }

    router.push(callbackURL)
    router.refresh()
  }

  async function handleGoogleSignIn() {
    setPending(true)
    setMessage(null)
    const result = await authClient.signIn.social({
      callbackURL,
      provider: "google",
    })
    setPending(false)

    if (result.error) {
      setMessageTone("error")
      setMessage(result.error.message ?? "Could not start Google sign-in.")
    }
  }

  return (
    <div className="space-y-4">
      <form className="space-y-3" onSubmit={handleEmailSignIn}>
        <Input
          autoComplete="email"
          name="email"
          placeholder="Email"
          required
          type="email"
        />
        <Input
          autoComplete="current-password"
          name="password"
          placeholder="Password"
          required
          type="password"
        />
        <Button className="w-full" disabled={pending} type="submit">
          <LogIn data-icon="inline-start" />
          Sign in
        </Button>
      </form>
      <Button
        className="w-full"
        disabled={pending || !googleEnabled}
        onClick={handleGoogleSignIn}
        type="button"
        variant="outline"
      >
        <Mail data-icon="inline-start" />
        Sign in with Google
      </Button>
      <FormMessage message={message} tone={messageTone} />
      {!googleEnabled && (
        <FormMessage message="Google sign-in is not configured for this environment." />
      )}
      <div className="flex items-center justify-between text-ui-control text-editor-text-muted">
        <Link className="hover:text-editor-text" href="/sign-up">
          Create account
        </Link>
        <Link className="hover:text-editor-text" href="/forgot-password">
          Forgot password?
        </Link>
      </div>
    </div>
  )
}

export function SignUpForm({ googleEnabled }: { googleEnabled: boolean }) {
  const [message, setMessage] = useState<string | null>(null)
  const [tone, setTone] = useState<"error" | "success">("success")
  const [pending, setPending] = useState(false)

  async function handleEmailSignUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setMessage(null)

    const form = new FormData(event.currentTarget)
    const name = String(form.get("name") ?? "")
    const email = String(form.get("email") ?? "")
    const password = String(form.get("password") ?? "")

    const result = await authClient.signUp.email({
      callbackURL: "/design",
      email,
      name,
      password,
    })
    setPending(false)

    if (result.error) {
      setTone("error")
      setMessage(result.error.message ?? "Could not create your account.")
      return
    }

    setTone("success")
    setMessage("Check your email to verify your account.")
  }

  async function handleGoogleSignIn() {
    setPending(true)
    setMessage(null)
    const result = await authClient.signIn.social({
      callbackURL: "/design",
      provider: "google",
    })
    setPending(false)

    if (result.error) {
      setTone("error")
      setMessage(result.error.message ?? "Could not start Google sign-in.")
    }
  }

  return (
    <div className="space-y-4">
      <form className="space-y-3" onSubmit={handleEmailSignUp}>
        <Input
          autoComplete="name"
          name="name"
          placeholder="Name"
          required
          type="text"
        />
        <Input
          autoComplete="email"
          name="email"
          placeholder="Email"
          required
          type="email"
        />
        <Input
          autoComplete="new-password"
          minLength={8}
          name="password"
          placeholder="Password"
          required
          type="password"
        />
        <Button className="w-full" disabled={pending} type="submit">
          Create account
        </Button>
      </form>
      <Button
        className="w-full"
        disabled={pending || !googleEnabled}
        onClick={handleGoogleSignIn}
        type="button"
        variant="outline"
      >
        <Mail data-icon="inline-start" />
        Continue with Google
      </Button>
      <FormMessage message={message} tone={tone} />
      {!googleEnabled && (
        <FormMessage message="Google sign-in is not configured for this environment." />
      )}
      <p className="text-ui-control text-editor-text-muted">
        Already have an account?{" "}
        <Link className="text-editor-text hover:underline" href="/sign-in">
          Sign in
        </Link>
      </p>
    </div>
  )
}

export function ForgotPasswordForm() {
  const [message, setMessage] = useState<string | null>(null)
  const [tone, setTone] = useState<"error" | "success">("success")
  const [pending, setPending] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setMessage(null)
    const email = String(new FormData(event.currentTarget).get("email") ?? "")
    const result = await authClient.requestPasswordReset({
      email,
      redirectTo: `${window.location.origin}/reset-password`,
    })
    setPending(false)

    if (result.error) {
      setTone("error")
      setMessage(result.error.message ?? "Could not send reset instructions.")
      return
    }

    setTone("success")
    setMessage("If that email exists, reset instructions are on the way.")
  }

  return (
    <form className="space-y-3" onSubmit={handleSubmit}>
      <Input
        autoComplete="email"
        name="email"
        placeholder="Email"
        required
        type="email"
      />
      <Button className="w-full" disabled={pending} type="submit">
        <RotateCcw data-icon="inline-start" />
        Send reset link
      </Button>
      <FormMessage message={message} tone={tone} />
      <Link
        className="block text-ui-control text-editor-text-muted hover:text-editor-text"
        href="/sign-in"
      >
        Back to sign in
      </Link>
    </form>
  )
}

export function ResetPasswordForm({ token }: { token: string | null }) {
  const router = useRouter()
  const [message, setMessage] = useState<string | null>(
    token ? null : "This reset link is missing a token."
  )
  const [pending, setPending] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token) return

    setPending(true)
    setMessage(null)
    const form = new FormData(event.currentTarget)
    const password = String(form.get("password") ?? "")
    const result = await authClient.resetPassword({
      newPassword: password,
      token,
    })
    setPending(false)

    if (result.error) {
      setMessage(result.error.message ?? "Could not reset your password.")
      return
    }

    router.push("/sign-in")
  }

  return (
    <form className="space-y-3" onSubmit={handleSubmit}>
      <Input
        autoComplete="new-password"
        disabled={!token}
        minLength={8}
        name="password"
        placeholder="New password"
        required
        type="password"
      />
      <Button className="w-full" disabled={pending || !token} type="submit">
        Reset password
      </Button>
      <FormMessage message={message} tone="error" />
    </form>
  )
}

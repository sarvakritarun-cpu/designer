"use client"

import {
  useMemo,
  useState,
  type ComponentProps,
  type FormEvent,
  type ReactNode,
} from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  CircleAlert,
  Eye,
  EyeOff,
  Info,
  LoaderCircle,
  LockKeyhole,
  Mail,
  UserRound,
  type LucideIcon,
} from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"

import { Button, buttonVariants } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"

import { authClient } from "@/lib/auth-client"

type MessageTone = "neutral" | "error" | "success"

function AuthFormMotion({ children }: { children: ReactNode }) {
  const reduceMotion = useReducedMotion()

  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      className="space-y-5"
      initial={reduceMotion ? false : { opacity: 0, y: 10 }}
      layout={!reduceMotion}
      transition={{
        duration: 0.3,
        ease: [0.22, 1, 0.36, 1],
        layout: {
          duration: 0.32,
          ease: [0.22, 1, 0.36, 1],
        },
      }}
    >
      {children}
    </motion.div>
  )
}

function FormMessage({
  message,
  tone = "neutral",
}: {
  message: string | null
  tone?: MessageTone
}) {
  const reduceMotion = useReducedMotion()
  const MessageIcon =
    tone === "error" ? CircleAlert : tone === "success" ? CheckCircle2 : Info

  return (
    <AnimatePresence initial={false}>
      {message ? (
        <motion.div
          animate={{ height: "auto", opacity: 1, y: 0 }}
          aria-live={tone === "error" ? "assertive" : "polite"}
          className={`flex items-start gap-2 overflow-hidden rounded-editor-control border px-3 py-2.5 text-ui-control leading-5 ${
            tone === "error"
              ? "border-destructive/25 bg-destructive/8 text-destructive"
              : tone === "success"
                ? "border-agent-export/25 bg-agent-export/8 text-agent-export"
                : "border-editor-border bg-editor-surface text-editor-text-muted"
          }`}
          exit={
            reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0, y: -4 }
          }
          initial={reduceMotion ? false : { height: 0, opacity: 0, y: -4 }}
          role={tone === "error" ? "alert" : "status"}
          transition={{
            duration: reduceMotion ? 0 : 0.22,
            ease: "easeOut",
          }}
        >
          <MessageIcon
            className="mt-0.5 size-3.5 shrink-0"
            aria-hidden="true"
          />
          <span>{message}</span>
        </motion.div>
      ) : null}
    </AnimatePresence>
  )
}

type AuthFieldProps = Omit<ComponentProps<typeof Input>, "id"> & {
  icon: LucideIcon
  id: string
  label: string
  labelAction?: ReactNode
}

function AuthField({
  className = "",
  icon: Icon,
  id,
  label,
  labelAction,
  ...props
}: AuthFieldProps) {
  return (
    <div className="space-y-1.5">
      <div className="flex min-h-4 items-center justify-between gap-3">
        <label
          className="text-ui-control font-medium text-editor-text"
          htmlFor={id}
        >
          {label}
        </label>
        {labelAction}
      </div>
      <div className="relative">
        <Icon
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-editor-text-muted"
        />
        <Input
          className={`h-10 pr-3 pl-9 placeholder:text-editor-text-muted/75 ${className}`}
          id={id}
          {...props}
        />
      </div>
    </div>
  )
}

type PasswordFieldProps = Omit<AuthFieldProps, "icon" | "type"> & {
  revealLabel?: string
}

function PasswordField({
  className = "",
  id,
  label,
  labelAction,
  revealLabel = "password",
  ...props
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)
  const reduceMotion = useReducedMotion()

  return (
    <div className="space-y-1.5">
      <div className="flex min-h-4 items-center justify-between gap-3">
        <label
          className="text-ui-control font-medium text-editor-text"
          htmlFor={id}
        >
          {label}
        </label>
        {labelAction}
      </div>
      <div className="relative">
        <LockKeyhole
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-editor-text-muted"
        />
        <Input
          {...props}
          className={`h-10 pr-10 pl-9 placeholder:text-editor-text-muted/75 ${className}`}
          id={id}
          type={visible ? "text" : "password"}
        />
        <button
          aria-label={`${visible ? "Hide" : "Show"} ${revealLabel}`}
          aria-pressed={visible}
          className="absolute inset-y-px right-px grid w-9 place-items-center rounded-editor-control text-editor-text-muted transition-colors hover:bg-editor-control-hover hover:text-editor-text focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-editor-focus/30 focus-visible:outline-none"
          onClick={() => setVisible((current) => !current)}
          type="button"
        >
          <AnimatePresence initial={false} mode="wait">
            <motion.span
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              className="grid size-4 place-items-center"
              exit={
                reduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, rotate: 10, scale: 0.72 }
              }
              initial={
                reduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, rotate: -10, scale: 0.72 }
              }
              key={visible ? "visible" : "hidden"}
              transition={{ duration: reduceMotion ? 0 : 0.16 }}
            >
              {visible ? (
                <EyeOff className="size-4" />
              ) : (
                <Eye className="size-4" />
              )}
            </motion.span>
          </AnimatePresence>
        </button>
      </div>
    </div>
  )
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path
        d="M21.6 12.23c0-.71-.06-1.4-.18-2.07H12v3.92h5.38a4.6 4.6 0 0 1-2 3.02v2.54h3.24c1.9-1.74 2.98-4.31 2.98-7.4Z"
        fill="#4285F4"
      />
      <path
        d="M12 22c2.7 0 4.97-.9 6.62-2.42l-3.24-2.53c-.9.6-2.05.96-3.38.96-2.61 0-4.82-1.76-5.61-4.13H3.04v2.61A10 10 0 0 0 12 22Z"
        fill="#34A853"
      />
      <path
        d="M6.39 13.88a6.02 6.02 0 0 1 0-3.76V7.51H3.04a10 10 0 0 0 0 8.98l3.35-2.61Z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.99c1.47 0 2.79.5 3.83 1.5l2.87-2.87A9.62 9.62 0 0 0 12 2a10 10 0 0 0-8.96 5.51l3.35 2.61C7.18 7.75 9.39 5.99 12 5.99Z"
        fill="#EA4335"
      />
    </svg>
  )
}

function FormDivider() {
  return (
    <div className="flex items-center gap-3" role="separator">
      <span className="h-px flex-1 bg-editor-border" />
      <span className="text-ui-meta text-editor-text-muted">or</span>
      <span className="h-px flex-1 bg-editor-border" />
    </div>
  )
}

function SubmitButton({
  children,
  disabled = false,
  pending,
}: {
  children: ReactNode
  disabled?: boolean
  pending: boolean
}) {
  return (
    <Button
      aria-busy={pending}
      className="w-full"
      disabled={pending || disabled}
      size="lg"
      type="submit"
    >
      {pending ? (
        <LoaderCircle
          aria-hidden="true"
          className="animate-spin"
          data-icon="inline-start"
        />
      ) : null}
      {children}
    </Button>
  )
}

function GoogleButton({
  children,
  disabled,
  onClick,
}: {
  children: ReactNode
  disabled: boolean
  onClick: () => void
}) {
  return (
    <Button
      className="w-full"
      disabled={disabled}
      onClick={onClick}
      size="lg"
      type="button"
      variant="secondary"
    >
      <GoogleMark />
      {children}
    </Button>
  )
}

function AuthCompletion({
  actionHref,
  actionLabel,
  body,
  title,
}: {
  actionHref: string
  actionLabel: string
  body: string
  title: string
}) {
  const reduceMotion = useReducedMotion()

  return (
    <motion.div
      animate={{ opacity: 1, scale: 1, y: 0 }}
      className="rounded-editor-panel border border-editor-border bg-editor-surface p-5 text-center"
      initial={reduceMotion ? false : { opacity: 0, scale: 0.98, y: 8 }}
      transition={{
        duration: reduceMotion ? 0 : 0.3,
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      <span className="mx-auto grid size-11 place-items-center rounded-full bg-agent-export/10 text-agent-export">
        <Check className="size-5" aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-ui-title font-semibold text-editor-text">
        {title}
      </h2>
      <p className="mx-auto mt-2 max-w-xs text-ui-control leading-5 text-editor-text-muted">
        {body}
      </p>
      <Link
        className={buttonVariants({
          className: "mt-5 w-full",
          size: "lg",
        })}
        href={actionHref}
      >
        {actionLabel}
      </Link>
    </motion.div>
  )
}

export function callbackPath(value: string | null) {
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
    <AuthFormMotion>
      <GoogleButton
        disabled={pending || !googleEnabled}
        onClick={() => void handleGoogleSignIn()}
      >
        Continue with Google
      </GoogleButton>
      <FormDivider />
      <form className="space-y-4" onSubmit={handleEmailSignIn}>
        <AuthField
          autoComplete="email"
          icon={Mail}
          id="sign-in-email"
          label="Email"
          name="email"
          placeholder="you@example.com"
          required
          type="email"
        />
        <PasswordField
          autoComplete="current-password"
          id="sign-in-password"
          label="Password"
          labelAction={
            <Link
              className="text-ui-meta text-editor-text-muted hover:text-editor-text"
              href="/forgot-password"
            >
              Forgot password?
            </Link>
          }
          name="password"
          placeholder="Enter your password"
          required
        />
        <SubmitButton pending={pending}>Sign in</SubmitButton>
      </form>
      <FormMessage message={message} tone={messageTone} />
      {!googleEnabled ? (
        <FormMessage message="Google sign-in is not configured for this environment." />
      ) : null}
      <p className="text-center text-ui-control text-editor-text-muted">
        New to Sarvakrit?{" "}
        <Link
          className="font-medium text-editor-text hover:underline"
          href="/sign-up"
        >
          Create an account
        </Link>
      </p>
    </AuthFormMotion>
  )
}

export function SignUpForm({ googleEnabled }: { googleEnabled: boolean }) {
  const [message, setMessage] = useState<string | null>(null)
  const [tone, setTone] = useState<"error" | "success">("success")
  const [pending, setPending] = useState(false)
  const [complete, setComplete] = useState(false)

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

    setComplete(true)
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

  if (complete) {
    return (
      <AuthCompletion
        actionHref="/sign-in"
        actionLabel="Return to sign in"
        body="We sent a verification link to your email address. Open it to activate your account."
        title="Check your inbox"
      />
    )
  }

  return (
    <AuthFormMotion>
      <GoogleButton
        disabled={pending || !googleEnabled}
        onClick={() => void handleGoogleSignIn()}
      >
        Continue with Google
      </GoogleButton>
      <FormDivider />
      <form className="space-y-4" onSubmit={handleEmailSignUp}>
        <AuthField
          autoComplete="name"
          icon={UserRound}
          id="sign-up-name"
          label="Name"
          name="name"
          placeholder="Your name"
          required
          type="text"
        />
        <AuthField
          autoComplete="email"
          icon={Mail}
          id="sign-up-email"
          label="Email"
          name="email"
          placeholder="you@example.com"
          required
          type="email"
        />
        <PasswordField
          autoComplete="new-password"
          id="sign-up-password"
          label="Password"
          minLength={8}
          name="password"
          placeholder="At least 8 characters"
          required
        />
        <SubmitButton pending={pending}>Create account</SubmitButton>
      </form>
      <FormMessage message={message} tone={tone} />
      {!googleEnabled ? (
        <FormMessage message="Google sign-in is not configured for this environment." />
      ) : null}
      <p className="text-center text-ui-control text-editor-text-muted">
        Already have an account?{" "}
        <Link
          className="font-medium text-editor-text hover:underline"
          href="/sign-in"
        >
          Sign in
        </Link>
      </p>
    </AuthFormMotion>
  )
}

export function ForgotPasswordForm() {
  const [message, setMessage] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [complete, setComplete] = useState(false)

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
      setMessage(result.error.message ?? "Could not send reset instructions.")
      return
    }

    setComplete(true)
  }

  if (complete) {
    return (
      <AuthCompletion
        actionHref="/sign-in"
        actionLabel="Return to sign in"
        body="If an account exists for that address, reset instructions are on the way."
        title="Check your inbox"
      />
    )
  }

  return (
    <AuthFormMotion>
      <form className="space-y-4" onSubmit={handleSubmit}>
        <AuthField
          autoComplete="email"
          icon={Mail}
          id="forgot-password-email"
          label="Email"
          name="email"
          placeholder="you@example.com"
          required
          type="email"
        />
        <SubmitButton pending={pending}>Send reset link</SubmitButton>
      </form>
      <FormMessage message={message} tone="error" />
      <Link
        className="flex items-center justify-center gap-1.5 text-ui-control font-medium text-editor-text-muted hover:text-editor-text"
        href="/sign-in"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" />
        Back to sign in
      </Link>
    </AuthFormMotion>
  )
}

export function ResetPasswordForm({ token }: { token: string | null }) {
  const [message, setMessage] = useState<string | null>(
    token ? null : "This reset link is missing a token."
  )
  const [pending, setPending] = useState(false)
  const [complete, setComplete] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!token) return

    setPending(true)
    setMessage(null)
    const form = new FormData(event.currentTarget)
    const password = String(form.get("password") ?? "")
    const confirmation = String(form.get("passwordConfirmation") ?? "")

    if (password !== confirmation) {
      setPending(false)
      setMessage("Passwords do not match.")
      return
    }

    const result = await authClient.resetPassword({
      newPassword: password,
      token,
    })
    setPending(false)

    if (result.error) {
      setMessage(result.error.message ?? "Could not reset your password.")
      return
    }

    setComplete(true)
  }

  if (complete) {
    return (
      <AuthCompletion
        actionHref="/sign-in"
        actionLabel="Sign in with new password"
        body="Your password has been updated. You can now use it to access your design workspace."
        title="Password updated"
      />
    )
  }

  return (
    <AuthFormMotion>
      <form className="space-y-4" onSubmit={handleSubmit}>
        <PasswordField
          autoComplete="new-password"
          disabled={!token}
          id="reset-password"
          label="New password"
          minLength={8}
          name="password"
          placeholder="At least 8 characters"
          required
        />
        <PasswordField
          autoComplete="new-password"
          disabled={!token}
          id="reset-password-confirmation"
          label="Confirm new password"
          minLength={8}
          name="passwordConfirmation"
          placeholder="Enter it again"
          required
          revealLabel="password confirmation"
        />
        <SubmitButton disabled={!token} pending={pending}>
          Reset password
        </SubmitButton>
      </form>
      <FormMessage message={message} tone="error" />
      <Link
        className="flex items-center justify-center gap-1.5 text-ui-control font-medium text-editor-text-muted hover:text-editor-text"
        href="/sign-in"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" />
        Back to sign in
      </Link>
    </AuthFormMotion>
  )
}

export function VerifyEmailStatus() {
  return (
    <AuthCompletion
      actionHref="/sign-in"
      actionLabel="Return to sign in"
      body="Open the verification link we sent to your inbox, then return here to sign in."
      title="Verification email sent"
    />
  )
}

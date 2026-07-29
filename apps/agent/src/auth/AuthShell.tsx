import type { ReactNode } from "react"
import Image from "next/image"
import Link from "next/link"
import { LockKeyhole } from "lucide-react"

export function AuthShell({
  children,
  subtitle,
  title,
}: {
  children: ReactNode
  subtitle: string
  title: string
}) {
  return (
    <main className="relative flex min-h-dvh overflow-hidden bg-editor-canvas px-4 py-20 text-editor-text sm:px-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 [background-image:linear-gradient(to_right,var(--editor-border)_1px,transparent_1px),linear-gradient(to_bottom,var(--editor-border)_1px,transparent_1px)] [mask-image:linear-gradient(to_bottom,black,transparent_78%)] [background-size:2rem_2rem] opacity-60"
      />

      <Link
        aria-label="Sarvakrit Designer home"
        className="absolute top-5 left-5 z-10 flex items-center gap-2.5 rounded-full border border-transparent py-1 pr-3 pl-1 text-ui-title font-medium transition-colors hover:border-editor-border hover:bg-editor-panel focus-visible:border-editor-focus focus-visible:ring-3 focus-visible:ring-editor-focus/25 focus-visible:outline-none sm:top-7 sm:left-8"
        href="/"
      >
        <Image
          alt=""
          aria-hidden="true"
          className="size-8 rounded-full"
          height={32}
          priority
          src="/logo.png"
          width={32}
        />
        Sarvakrit Designer
      </Link>

      <div className="relative z-10 m-auto w-full max-w-[27rem]">
        <section
          className="rounded-editor-panel border border-editor-border bg-editor-panel p-5 shadow-editor-panel sm:p-7"
          data-testid="auth-card"
        >
          <header className="mb-6">
            <h1 className="text-[1.55rem] leading-tight font-semibold tracking-[-0.025em]">
              {title}
            </h1>
            <p className="mt-2 max-w-sm text-ui-control leading-5 text-editor-text-muted">
              {subtitle}
            </p>
          </header>
          {children}
        </section>

        <p className="mt-4 flex items-center justify-center gap-1.5 text-ui-meta text-editor-text-muted">
          <LockKeyhole className="size-3" aria-hidden="true" />
          Secure access to your editable design workspace
        </p>
      </div>
    </main>
  )
}

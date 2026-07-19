import type { ReactNode } from "react"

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
    <main className="flex min-h-dvh items-center justify-center bg-editor-canvas px-4 py-8 text-editor-text">
      <section className="w-full max-w-[380px]">
        <div className="mb-6">
          <p className="text-ui-meta font-medium tracking-normal text-editor-text-muted">
            Sarvakrit Designer
          </p>
          <h1 className="mt-2 text-[1.5rem] leading-tight font-semibold tracking-normal">
            {title}
          </h1>
          <p className="mt-2 text-ui-control leading-5 text-editor-text-muted">
            {subtitle}
          </p>
        </div>
        {children}
      </section>
    </main>
  )
}

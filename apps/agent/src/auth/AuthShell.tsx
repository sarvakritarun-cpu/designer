"use client"

import type { ReactNode } from "react"
import Image from "next/image"
import Link from "next/link"
import { LockKeyhole } from "lucide-react"
import { motion, useReducedMotion } from "motion/react"

export function AuthShell({
  children,
  subtitle,
  title,
}: {
  children: ReactNode
  subtitle: string
  title: string
}) {
  const reduceMotion = useReducedMotion()

  return (
    <main className="relative flex min-h-dvh overflow-hidden bg-editor-canvas px-4 py-20 text-editor-text sm:px-6">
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

      <motion.div
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="relative z-10 m-auto w-full max-w-[27rem]"
        initial={reduceMotion ? false : { opacity: 0, scale: 0.985, y: 18 }}
        transition={{
          duration: 0.42,
          ease: [0.22, 1, 0.36, 1],
        }}
      >
        <motion.section
          className="rounded-editor-panel border border-editor-border bg-editor-panel p-5 shadow-editor-panel sm:p-7"
          data-motion-panel="true"
          data-testid="auth-card"
          layout={!reduceMotion}
          transition={{
            layout: {
              duration: 0.32,
              ease: [0.22, 1, 0.36, 1],
            },
          }}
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
        </motion.section>

        <motion.p
          animate={{ opacity: 1, y: 0 }}
          className="mt-4 flex items-center justify-center gap-1.5 text-ui-meta text-editor-text-muted"
          initial={reduceMotion ? false : { opacity: 0, y: 6 }}
          transition={{
            delay: reduceMotion ? 0 : 0.18,
            duration: 0.32,
            ease: "easeOut",
          }}
        >
          <LockKeyhole className="size-3" aria-hidden="true" />
          Secure access to your editable design workspace
        </motion.p>
      </motion.div>
    </main>
  )
}

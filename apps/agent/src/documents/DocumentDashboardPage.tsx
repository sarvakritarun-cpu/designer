"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { FilePlus2, MoreHorizontal, RotateCcw, Trash2 } from "lucide-react"

import type { DesignerDocumentSummary } from "@workspace/agent-contracts"
import { TooltipProvider } from "@workspace/ui/components/tooltip"
import { AuthenticatedUserProvider } from "@/auth/AuthenticatedUserContext"
import { AccountMenu } from "@/auth/AccountMenu"
import type { AuthenticatedDesignerUser } from "@/auth/auth-types"
import { ThemeProvider } from "@/components/theme-provider"
import {
  createCloudDocument,
  deleteCloudDocument,
  listCloudDocuments,
  restoreCloudDocument,
  updateCloudDocument,
} from "@/editor/cloud/document-client"

function NewDocumentCard() {
  const router = useRouter()
  const [creating, setCreating] = useState(false)

  return (
    <button
      aria-busy={creating}
      className="group overflow-hidden rounded-xl border border-dashed border-border bg-panel/55 text-left shadow-md transition-[border-color,background-color] hover:border-muted-foreground/40 hover:bg-panel disabled:pointer-events-none disabled:opacity-60"
      disabled={creating}
      onClick={() => {
        setCreating(true)
        void createCloudDocument()
          .then((document) => router.push(`/design/${document.id}`))
          .catch(() => setCreating(false))
      }}
      type="button"
    >
      <span className="flex aspect-[16/10] items-center justify-center bg-background transition-colors group-hover:bg-accent">
        <span className="grid size-11 place-items-center rounded-full border border-border bg-panel text-foreground shadow-md">
          <FilePlus2 className="size-5" />
        </span>
      </span>
      <span className="block p-4">
        <span className="block text-sm font-medium text-foreground">
          {creating ? "Creating…" : "New design"}
        </span>
        <span className="mt-1 block text-xs text-muted-foreground">
          Start with a blank canvas
        </span>
      </span>
    </button>
  )
}

function DocumentCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="overflow-hidden rounded-xl border border-border bg-panel shadow-md"
    >
      <div className="aspect-[16/10] animate-pulse bg-muted" />
      <div className="space-y-2 p-4">
        <div className="h-3 w-2/5 animate-pulse rounded-full bg-muted" />
        <div className="h-2.5 w-3/5 animate-pulse rounded-full bg-muted" />
      </div>
    </div>
  )
}

function DocumentCard({
  document,
  onChanged,
}: {
  document: DesignerDocumentSummary
  onChanged(): void
}) {
  const router = useRouter()
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <article className="group overflow-hidden rounded-xl border border-border bg-panel shadow-md transition-colors hover:border-muted-foreground/40">
      <button
        className="block aspect-[16/10] w-full bg-background transition-colors hover:bg-accent"
        onClick={() => router.push(`/design/${document.id}`)}
        type="button"
      >
        <span className="text-sm text-muted-foreground">Open design</span>
      </button>
      <div className="flex items-center justify-between p-4">
        <button
          className="min-w-0 text-left"
          onClick={() => router.push(`/design/${document.id}`)}
          type="button"
        >
          <h2 className="truncate text-sm font-medium text-foreground">
            {document.title}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Updated {new Date(document.updatedAt).toLocaleString()}
          </p>
        </button>
        <div className="relative">
          <button
            aria-label={`Actions for ${document.title}`}
            className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            onClick={() => setMenuOpen((value) => !value)}
            type="button"
          >
            <MoreHorizontal className="size-4" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 z-10 mt-1 w-36 rounded-lg border border-border bg-panel p-1 text-foreground shadow-lg">
              <button
                className="w-full rounded-md px-3 py-2 text-left text-sm hover:bg-accent"
                onClick={() => {
                  const title = window.prompt("Rename design", document.title)
                  setMenuOpen(false)
                  if (!title?.trim()) return
                  void updateCloudDocument(document.id, {
                    title: title.trim(),
                  }).then(onChanged)
                }}
                type="button"
              >
                Rename
              </button>
              <button
                className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-destructive hover:bg-destructive/10"
                onClick={() => {
                  setMenuOpen(false)
                  if (!window.confirm(`Move “${document.title}” to trash?`)) {
                    return
                  }
                  void deleteCloudDocument(document.id).then(onChanged)
                }}
                type="button"
              >
                <Trash2 className="size-3.5" />
                Trash
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  )
}

function Dashboard() {
  const [documents, setDocuments] = useState<DesignerDocumentSummary[]>([])
  const [trash, setTrash] = useState<DesignerDocumentSummary[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [trashNextCursor, setTrashNextCursor] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setError(null)
    try {
      const [active, deleted] = await Promise.all([
        listCloudDocuments(),
        listCloudDocuments({ deleted: true }),
      ])
      setDocuments(active.documents)
      setNextCursor(active.nextCursor)
      setTrash(deleted.documents)
      setTrashNextCursor(deleted.nextCursor)
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Unable to load designs"
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    void Promise.all([
      listCloudDocuments(),
      listCloudDocuments({ deleted: true }),
    ])
      .then(([currentDocuments, deletedDocuments]) => {
        if (!active) return
        setDocuments(currentDocuments.documents)
        setNextCursor(currentDocuments.nextCursor)
        setTrash(deletedDocuments.documents)
        setTrashNextCursor(deletedDocuments.nextCursor)
      })
      .catch((reason) => {
        if (!active) return
        setError(
          reason instanceof Error ? reason.message : "Unable to load designs"
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <main className="relative min-h-dvh bg-background text-foreground">
      <div className="absolute top-4 right-4 z-20 sm:top-6 sm:right-6">
        <AccountMenu />
      </div>
      <div className="mx-auto max-w-7xl px-5 pt-20 pb-8 sm:px-6 sm:pt-24">
        {error && (
          <div className="mb-6 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
            {error}
          </div>
        )}
        <section
          aria-label="Your designs"
          className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
          <NewDocumentCard />
          {loading ? (
            <>
              <DocumentCardSkeleton />
              <DocumentCardSkeleton />
              <DocumentCardSkeleton />
            </>
          ) : (
            documents.map((document) => (
              <DocumentCard
                document={document}
                key={document.id}
                onChanged={() => void refresh()}
              />
            ))
          )}
        </section>
        {nextCursor && (
          <button
            className="mt-6 rounded-md border border-border bg-panel px-4 py-2 text-sm hover:bg-accent"
            onClick={() => {
              void listCloudDocuments({ cursor: nextCursor }).then((page) => {
                setDocuments((current) => [
                  ...current,
                  ...page.documents.filter(
                    (document) =>
                      !current.some((existing) => existing.id === document.id)
                  ),
                ])
                setNextCursor(page.nextCursor)
              })
            }}
            type="button"
          >
            Load more designs
          </button>
        )}
        {trash.length > 0 && (
          <section className="mt-12">
            <h2 className="mb-3 text-sm font-medium text-muted-foreground">
              Trash
            </h2>
            <div className="space-y-2">
              {trash.map((document) => (
                <div
                  className="flex items-center justify-between rounded-lg border border-border bg-panel px-4 py-3"
                  key={document.id}
                >
                  <span className="text-sm">{document.title}</span>
                  <button
                    className="flex items-center gap-2 rounded-md px-3 py-1.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
                    onClick={() =>
                      void restoreCloudDocument(document.id).then(refresh)
                    }
                    type="button"
                  >
                    <RotateCcw className="size-3.5" />
                    Restore
                  </button>
                </div>
              ))}
            </div>
            {trashNextCursor && (
              <button
                className="mt-3 rounded-md border border-border bg-panel px-3 py-1.5 text-xs hover:bg-accent"
                onClick={() => {
                  void listCloudDocuments({
                    cursor: trashNextCursor,
                    deleted: true,
                  }).then((page) => {
                    setTrash((current) => [
                      ...current,
                      ...page.documents.filter(
                        (document) =>
                          !current.some(
                            (existing) => existing.id === document.id
                          )
                      ),
                    ])
                    setTrashNextCursor(page.nextCursor)
                  })
                }}
                type="button"
              >
                Load more trash
              </button>
            )}
          </section>
        )}
      </div>
    </main>
  )
}

export function DocumentDashboardPage({
  user,
}: {
  user: AuthenticatedDesignerUser
}) {
  return (
    <AuthenticatedUserProvider user={user}>
      <ThemeProvider>
        <TooltipProvider>
          <Dashboard />
        </TooltipProvider>
      </ThemeProvider>
    </AuthenticatedUserProvider>
  )
}

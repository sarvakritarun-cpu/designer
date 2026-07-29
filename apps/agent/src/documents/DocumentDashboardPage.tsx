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
      className="group overflow-hidden rounded-editor-panel border border-dashed border-editor-border bg-editor-panel/55 text-left shadow-editor-panel transition-[border-color,background-color] hover:border-editor-text-muted/40 hover:bg-editor-panel disabled:pointer-events-none disabled:opacity-60"
      disabled={creating}
      onClick={() => {
        setCreating(true)
        void createCloudDocument()
          .then((document) => router.push(`/design/${document.id}`))
          .catch(() => setCreating(false))
      }}
      type="button"
    >
      <span className="flex aspect-[16/10] items-center justify-center bg-editor-surface transition-colors group-hover:bg-editor-control-hover">
        <span className="grid size-11 place-items-center rounded-full border border-editor-border bg-editor-panel text-editor-text shadow-editor-panel">
          <FilePlus2 className="size-5" />
        </span>
      </span>
      <span className="block p-4">
        <span className="block text-ui-title font-medium text-editor-text">
          {creating ? "Creating…" : "New design"}
        </span>
        <span className="mt-1 block text-ui-meta text-editor-text-muted">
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
      className="overflow-hidden rounded-editor-panel border border-editor-border bg-editor-panel shadow-editor-panel"
    >
      <div className="aspect-[16/10] animate-pulse bg-editor-control" />
      <div className="space-y-2 p-4">
        <div className="h-3 w-2/5 animate-pulse rounded-full bg-editor-control" />
        <div className="h-2.5 w-3/5 animate-pulse rounded-full bg-editor-control" />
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
    <article className="group overflow-hidden rounded-editor-panel border border-editor-border bg-editor-panel shadow-editor-panel transition-colors hover:border-editor-text-muted/40">
      <button
        className="block aspect-[16/10] w-full bg-editor-surface transition-colors hover:bg-editor-control-hover"
        onClick={() => router.push(`/design/${document.id}`)}
        type="button"
      >
        <span className="text-ui-title text-editor-text-muted">
          Open design
        </span>
      </button>
      <div className="flex items-center justify-between p-4">
        <button
          className="min-w-0 text-left"
          onClick={() => router.push(`/design/${document.id}`)}
          type="button"
        >
          <h2 className="truncate text-ui-title font-medium text-editor-text">
            {document.title}
          </h2>
          <p className="mt-1 text-ui-meta text-editor-text-muted">
            Updated {new Date(document.updatedAt).toLocaleString()}
          </p>
        </button>
        <div className="relative">
          <button
            aria-label={`Actions for ${document.title}`}
            className="rounded-editor-control p-2 text-editor-text-muted transition-colors hover:bg-editor-control-hover hover:text-editor-text"
            onClick={() => setMenuOpen((value) => !value)}
            type="button"
          >
            <MoreHorizontal className="size-4" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 z-10 mt-1 w-36 rounded-editor-section border border-editor-border bg-editor-panel p-1 text-editor-text shadow-editor-popover">
              <button
                className="w-full rounded-editor-control px-3 py-2 text-left text-ui-title hover:bg-editor-control-hover"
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
                className="flex w-full items-center gap-2 rounded-editor-control px-3 py-2 text-left text-ui-title text-destructive hover:bg-destructive/10"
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
    <main className="relative min-h-dvh bg-editor-canvas text-editor-text">
      <div className="absolute top-4 right-4 z-20 sm:top-6 sm:right-6">
        <AccountMenu />
      </div>
      <div className="mx-auto max-w-7xl px-5 pt-20 pb-8 sm:px-6 sm:pt-24">
        {error && (
          <div className="mb-6 rounded-editor-section border border-destructive/30 bg-destructive/10 p-4 text-ui-title text-destructive">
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
            className="mt-6 rounded-editor-control border border-editor-border bg-editor-panel px-4 py-2 text-ui-title hover:bg-editor-control-hover"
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
            <h2 className="mb-3 text-ui-title font-medium text-editor-text-muted">
              Trash
            </h2>
            <div className="space-y-2">
              {trash.map((document) => (
                <div
                  className="flex items-center justify-between rounded-editor-section border border-editor-border bg-editor-panel px-4 py-3"
                  key={document.id}
                >
                  <span className="text-ui-title">{document.title}</span>
                  <button
                    className="flex items-center gap-2 rounded-editor-control px-3 py-1.5 text-ui-meta text-editor-text-muted hover:bg-editor-control-hover hover:text-editor-text"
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
                className="mt-3 rounded-editor-control border border-editor-border bg-editor-panel px-3 py-1.5 text-ui-meta hover:bg-editor-control-hover"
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

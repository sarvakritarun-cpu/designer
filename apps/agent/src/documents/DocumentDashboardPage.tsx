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
import { LegacyDocumentImporter } from "@/editor/cloud/LegacyDocumentImporter"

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

function Dashboard({ user }: { user: AuthenticatedDesignerUser }) {
  const router = useRouter()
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
    <main className="min-h-dvh bg-editor-canvas text-editor-text">
      <header className="flex items-center justify-between border-b border-editor-border bg-editor-panel px-6 py-4">
        <div>
          <p className="text-ui-meta font-medium tracking-[0.2em] text-editor-text-muted uppercase">
            Sarvakrit Designer
          </p>
          <h1 className="mt-1 text-xl font-semibold">Your designs</h1>
        </div>
        <AccountMenu />
      </header>
      <div className="mx-auto max-w-7xl px-6 py-8">
        <LegacyDocumentImporter onImported={() => void refresh()} />
        <div className="mb-8 flex items-center justify-between">
          <p className="text-ui-title text-editor-text-muted">
            Cloud designs for {user.email}
          </p>
          <button
            className="flex items-center gap-2 rounded-editor-control bg-editor-text px-4 py-2.5 text-ui-title font-semibold text-editor-panel transition-opacity hover:opacity-85"
            onClick={() => {
              void createCloudDocument().then((document) =>
                router.push(`/design/${document.id}`)
              )
            }}
            type="button"
          >
            <FilePlus2 className="size-4" />
            New design
          </button>
        </div>
        {error && (
          <div className="mb-6 rounded-editor-section border border-destructive/30 bg-destructive/10 p-4 text-ui-title text-destructive">
            {error}
          </div>
        )}
        {loading ? (
          <p className="text-ui-title text-editor-text-muted">
            Loading designs…
          </p>
        ) : documents.length ? (
          <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {documents.map((document) => (
              <DocumentCard
                document={document}
                key={document.id}
                onChanged={() => void refresh()}
              />
            ))}
          </section>
        ) : (
          <section className="rounded-editor-panel border border-dashed border-editor-border bg-editor-panel/45 px-6 py-20 text-center">
            <h2 className="text-lg font-medium">Create your first design</h2>
            <p className="mt-2 text-ui-title text-editor-text-muted">
              Your work will be versioned and stored privately in R2.
            </p>
          </section>
        )}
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
          <Dashboard user={user} />
        </TooltipProvider>
      </ThemeProvider>
    </AuthenticatedUserProvider>
  )
}

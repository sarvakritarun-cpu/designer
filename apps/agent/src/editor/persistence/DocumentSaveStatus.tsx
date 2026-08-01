"use client"

import { useCallback, useState } from "react"
import {
  AlertTriangle,
  Check,
  CloudOff,
  LoaderCircle,
  RefreshCw,
} from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@workspace/ui/components/popover"
import {
  listCloudDocumentVersions,
  restoreCloudDocumentVersion,
} from "@/editor/cloud/document-client"

import { useOptionalDocumentPersistence } from "./PersistenceContext"

const LABEL = {
  conflict: "Conflict",
  error: "Save failed",
  offline: "Saved locally—offline",
  "read-only": "Read only",
  saved: "Saved",
  "saving-cloud": "Saving…",
  "saving-local": "Saving…",
} as const

function StatusIcon({ state }: { state: keyof typeof LABEL }) {
  if (state === "saving-cloud" || state === "saving-local") {
    return <LoaderCircle className="animate-spin" />
  }
  if (state === "offline") return <CloudOff />
  if (state === "error" || state === "conflict") return <AlertTriangle />
  return <Check />
}

export function DocumentSaveStatus() {
  const persistence = useOptionalDocumentPersistence()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [restoring, setRestoring] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [versions, setVersions] = useState<
    Awaited<ReturnType<typeof listCloudDocumentVersions>>
  >([])

  const loadVersions = useCallback(async () => {
    if (!persistence) return
    setLoading(true)
    setError(null)
    try {
      setVersions(await listCloudDocumentVersions(persistence.documentId))
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Unable to load history"
      )
    } finally {
      setLoading(false)
    }
  }, [persistence])

  if (!persistence) return null

  const restore = async (versionId: string) => {
    if (!persistence.credential) return
    setRestoring(versionId)
    setError(null)
    try {
      const flushed = await persistence.flush({ requireCloud: true })
      if (!flushed) {
        throw new Error("Save the current changes before restoring a version.")
      }
      await restoreCloudDocumentVersion({
        baseRevision: persistence.revisionRef.current,
        credential: persistence.credential,
        documentId: persistence.documentId,
        versionId,
      })
      window.location.reload()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Restore failed")
      setRestoring(null)
    }
  }

  return (
    <Popover
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen)
        if (nextOpen) void loadVersions()
      }}
      open={open}
    >
      <PopoverTrigger
        aria-label={`Document status: ${LABEL[persistence.saveState]}`}
        className="flex h-7 items-center gap-1.5 rounded-full px-2 text-ui-control text-editor-text-muted hover:bg-editor-control-hover hover:text-editor-text"
      >
        <StatusIcon state={persistence.saveState} />
        <span>{LABEL[persistence.saveState]}</span>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80" sideOffset={8}>
        <PopoverHeader>
          <PopoverTitle>{LABEL[persistence.saveState]}</PopoverTitle>
          <PopoverDescription>
            {persistence.lastSavedAt
              ? `Cloud save verified ${new Date(persistence.lastSavedAt).toLocaleTimeString()}.`
              : persistence.hasUnsyncedChanges
                ? "A local recovery checkpoint is available on this device."
                : "No unsynced changes."}
          </PopoverDescription>
        </PopoverHeader>
        {(persistence.saveState === "error" ||
          persistence.saveState === "offline") && (
          <Button onClick={persistence.retry} size="sm" variant="secondary">
            <RefreshCw /> Retry cloud save
          </Button>
        )}
        <div className="border-t border-editor-border pt-3">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="font-medium">Version history</h3>
            <Button
              disabled={loading}
              onClick={() => void loadVersions()}
              size="xs"
              variant="ghost"
            >
              <RefreshCw className={loading ? "animate-spin" : ""} />
              Refresh
            </Button>
          </div>
          {error && <p className="mb-2 text-destructive">{error}</p>}
          {!loading && versions.length === 0 && !error && (
            <p className="text-editor-text-muted">No saved versions yet.</p>
          )}
          <div className="max-h-64 space-y-1 overflow-y-auto">
            {versions.map((version, index) => (
              <div
                className="flex items-center justify-between gap-3 rounded-editor-control px-2 py-2 hover:bg-editor-control-hover"
                key={version.id}
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">
                    {index === 0 ? "Current" : `Revision ${version.revision}`}
                  </p>
                  <p className="text-ui-meta text-editor-text-muted">
                    {new Date(version.committedAt).toLocaleString()} ·{" "}
                    {version.source.replaceAll("_", " ")}
                  </p>
                </div>
                {index > 0 && (
                  <div className="flex items-center">
                    <Button
                      onClick={() =>
                        window.open(
                          `/design/${persistence.documentId}?version=${encodeURIComponent(version.id)}`,
                          "_blank",
                          "noopener,noreferrer"
                        )
                      }
                      size="xs"
                      variant="ghost"
                    >
                      Preview
                    </Button>
                    {persistence.credential && (
                      <Button
                        disabled={restoring !== null}
                        onClick={() => void restore(version.id)}
                        size="xs"
                        variant="ghost"
                      >
                        {restoring === version.id ? "Restoring…" : "Restore"}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}

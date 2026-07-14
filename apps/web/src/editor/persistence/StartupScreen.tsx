import type { ReactNode } from "react"
import { AlertTriangle, LoaderCircle, LockKeyhole } from "lucide-react"

import { Button } from "@workspace/ui/components/button"

function ScreenCard({ children }: { children: ReactNode }) {
  return (
    <main className="grid h-dvh w-dvw place-items-center bg-editor-canvas p-6 text-editor-text">
      <section className="w-full max-w-md rounded-editor-panel border border-editor-border bg-editor-panel p-6 shadow-editor-panel">
        {children}
      </section>
    </main>
  )
}

export function RestoringScreen() {
  return (
    <ScreenCard>
      <div className="flex items-center gap-3">
        <LoaderCircle className="size-5 animate-spin text-editor-text-muted" />
        <div>
          <h1 className="font-heading text-ui-title font-semibold">
            Restoring design
          </h1>
          <p className="mt-1 text-ui-control text-editor-text-muted">
            Loading your latest local autosave…
          </p>
        </div>
      </div>
    </ScreenCard>
  )
}

export function LockedScreen({ onRetry }: { onRetry: () => void }) {
  return (
    <ScreenCard>
      <LockKeyhole className="mb-4 size-7 text-editor-text-muted" />
      <h1 className="font-heading text-ui-title font-semibold">
        Design open in another tab
      </h1>
      <p className="mt-2 text-ui-control leading-5 text-editor-text-muted">
        Close the other editor tab, then retry. Only one tab can edit this local
        design at a time.
      </p>
      <Button className="mt-5" onClick={onRetry} type="button">
        Retry
      </Button>
    </ScreenCard>
  )
}

export function StorageUnavailableScreen({
  error,
  onContinue,
  onRetry,
}: {
  error: Error
  onContinue: () => void
  onRetry: () => void
}) {
  return (
    <ScreenCard>
      <AlertTriangle className="mb-4 size-7 text-destructive" />
      <h1 className="font-heading text-ui-title font-semibold">
        Local storage is unavailable
      </h1>
      <p className="mt-2 text-ui-control leading-5 text-editor-text-muted">
        {error.message}. You can retry or continue without autosave.
      </p>
      <div className="mt-5 flex gap-2">
        <Button onClick={onRetry} type="button">
          Retry
        </Button>
        <Button onClick={onContinue} type="button" variant="secondary">
          Continue without autosave
        </Button>
      </div>
    </ScreenCard>
  )
}

export function RecoveryScreen({
  canDownload,
  canRestorePrevious,
  error,
  onDownload,
  onRestorePrevious,
  onRetry,
  onStartNew,
}: {
  canDownload: boolean
  canRestorePrevious: boolean
  error: Error
  onDownload: () => void
  onRestorePrevious: () => void
  onRetry: () => void
  onStartNew: () => void
}) {
  return (
    <ScreenCard>
      <AlertTriangle className="mb-4 size-7 text-destructive" />
      <h1 className="font-heading text-ui-title font-semibold">
        This autosave needs recovery
      </h1>
      <p className="mt-2 text-ui-control leading-5 text-editor-text-muted">
        {error.message}. The saved data has been preserved and will not be
        overwritten until you choose what to do.
      </p>
      <div className="mt-5 flex flex-wrap gap-2">
        {canRestorePrevious && (
          <Button onClick={onRestorePrevious} type="button">
            Restore previous save
          </Button>
        )}
        <Button onClick={onRetry} type="button" variant="secondary">
          Retry
        </Button>
        {canDownload && (
          <Button onClick={onDownload} type="button" variant="outline">
            Download recovery data
          </Button>
        )}
        <Button onClick={onStartNew} type="button" variant="destructive">
          Start new design
        </Button>
      </div>
    </ScreenCard>
  )
}

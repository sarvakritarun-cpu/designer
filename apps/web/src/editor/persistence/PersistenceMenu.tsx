import {
  AlertTriangle,
  Check,
  FilePlus2,
  HardDrive,
  LoaderCircle,
} from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"

import type {
  DocumentPersistence,
  SaveStatus,
} from "./use-document-persistence"

function statusContent(status: SaveStatus) {
  switch (status) {
    case "dirty":
    case "saving":
      return { icon: LoaderCircle, label: "Saving…", spin: true }
    case "error":
      return { icon: AlertTriangle, label: "Save failed", spin: false }
    case "disabled":
      return { icon: AlertTriangle, label: "Not saving", spin: false }
    default:
      return { icon: Check, label: "Saved", spin: false }
  }
}

export function PersistenceMenu({
  persistence,
}: {
  persistence: DocumentPersistence
}) {
  const content = statusContent(persistence.status)
  const StatusIcon = content.icon

  async function startNew() {
    const confirmed = window.confirm(
      "Start a new design? This permanently deletes the current local design and its backup."
    )
    if (confirmed) await persistence.startNew()
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Document autosave: ${content.label}`}
        render={
          <Button
            className="h-7 rounded-full px-2 text-ui-control"
            type="button"
            variant={persistence.status === "error" ? "destructive" : "ghost"}
          />
        }
      >
        <StatusIcon className={content.spin ? "animate-spin" : undefined} />
        <span>{content.label}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center gap-2">
            <HardDrive className="size-4" />
            Local autosave
          </DropdownMenuLabel>
          {persistence.status === "error" && (
            <DropdownMenuItem onClick={() => void persistence.retry()}>
              Retry save
            </DropdownMenuItem>
          )}
          {persistence.status === "disabled" && (
            <DropdownMenuLabel className="font-normal text-destructive">
              This design will be lost when the tab closes.
            </DropdownMenuLabel>
          )}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => void startNew()} variant="destructive">
          <FilePlus2 />
          Start new design
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

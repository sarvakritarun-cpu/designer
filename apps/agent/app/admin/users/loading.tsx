import { Card } from "@workspace/ui/components/card"
import { Skeleton } from "@workspace/ui/components/skeleton"

export default function AdminUsersLoading() {
  return (
    <main className="mx-auto w-full max-w-7xl px-3 py-5 sm:px-5 sm:py-6">
      <div className="mb-4 flex items-end justify-between">
        <div className="space-y-2">
          <Skeleton className="h-5 w-20" />
          <Skeleton className="h-3 w-60" />
        </div>
        <Skeleton className="hidden h-8 w-80 sm:block" />
      </div>
      <Card className="overflow-hidden shadow-none">
        <div className="grid h-9 grid-cols-6 items-center border-b border-editor-border px-3">
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton className="h-2.5 w-12" key={index} />
          ))}
        </div>
        {Array.from({ length: 8 }, (_, index) => (
          <div
            className="grid h-12 grid-cols-6 items-center border-b border-editor-border px-3 last:border-0"
            key={index}
          >
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-3 w-36" />
            <Skeleton className="h-7 w-24" />
            <Skeleton className="h-5 w-14" />
            <Skeleton className="h-3 w-20" />
            <Skeleton className="ml-auto size-7" />
          </div>
        ))}
      </Card>
    </main>
  )
}

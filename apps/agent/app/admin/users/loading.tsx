import { Card } from "@workspace/ui/components/card"
import { SkeletonBlock } from "@workspace/ui/components/skeleton"

export default function AdminUsersLoading() {
  return (
    <main className="mx-auto w-full max-w-7xl px-3 py-5 sm:px-5 sm:py-6">
      <div className="mb-4 flex items-end justify-between">
        <div className="space-y-2">
          <SkeletonBlock className="h-5 w-20" />
          <SkeletonBlock className="h-3 w-60" />
        </div>
        <SkeletonBlock className="hidden h-8 w-80 sm:block" />
      </div>
      <Card>
        <div className="grid h-9 grid-cols-6 items-center border-b border-border px-3">
          {Array.from({ length: 6 }, (_, index) => (
            <SkeletonBlock className="h-2.5 w-12" key={index} />
          ))}
        </div>
        {Array.from({ length: 8 }, (_, index) => (
          <div
            className="grid h-12 grid-cols-6 items-center border-b border-border px-3 last:border-0"
            key={index}
          >
            <SkeletonBlock className="h-6 w-32" />
            <SkeletonBlock className="h-3 w-36" />
            <SkeletonBlock className="h-7 w-24" />
            <SkeletonBlock className="h-5 w-14" />
            <SkeletonBlock className="h-3 w-20" />
            <SkeletonBlock className="ml-auto size-7" />
          </div>
        ))}
      </Card>
    </main>
  )
}

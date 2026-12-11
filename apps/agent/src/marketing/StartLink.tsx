import Link from "next/link"

/** Not prefetched: the editor is large, and most of it loads on arrival anyway. */
export function StartLink({ className = "" }: { className?: string }) {
  return (
    <Link
      className={`mk-button mk-button-primary ${className}`}
      href="/design"
      prefetch={false}
    >
      Start designing
    </Link>
  )
}

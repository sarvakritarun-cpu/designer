import { DesignerAppPage } from "@/DesignerAppPage"

export default async function DesignPage({
  searchParams,
}: {
  searchParams: Promise<{ test?: string }>
}) {
  // Spelled out so the build can drop the dashboard: see app/page.tsx.
  if (process.env.NEXT_PUBLIC_DESIGNER_ACCOUNTS_AND_AI === "1") {
    const { AccountDesignPage } = await import("@/documents/AccountDesignPage")
    return <AccountDesignPage searchParams={searchParams} />
  }

  return <DesignerAppPage />
}

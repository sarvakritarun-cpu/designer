import type { CloudPersistenceController } from "@/editor/cloud/use-cloud-document-persistence"

export const FINAL_CLOUD_FLUSH_TIMEOUT_MS = 15_000

export async function flushBeforeLogout(
  persistence: Pick<CloudPersistenceController, "flush"> | null,
  timeoutMs = FINAL_CLOUD_FLUSH_TIMEOUT_MS
) {
  if (!persistence) return true
  let timeoutId: ReturnType<typeof setTimeout> | null = null
  const timeout = new Promise<false>((resolve) => {
    timeoutId = setTimeout(() => resolve(false), timeoutMs)
  })
  try {
    return await Promise.race([
      persistence.flush({ requireCloud: true }),
      timeout,
    ])
  } catch {
    return false
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId)
  }
}

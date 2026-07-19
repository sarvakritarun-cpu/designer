import { DesignerAppPage } from "@/DesignerAppPage"
import { requirePageAuth } from "@/lib/auth-server"

export default async function Page() {
  const session = await requirePageAuth()

  return <DesignerAppPage user={session.user} />
}

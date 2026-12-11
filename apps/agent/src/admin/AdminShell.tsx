"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { ArrowLeft, Menu, ShieldCheck, Users } from "lucide-react"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@workspace/ui/components/avatar"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from "@workspace/ui/components/breadcrumb"
import { Button } from "@workspace/ui/components/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@workspace/ui/components/sheet"
import type { ReactNode } from "react"

type AdminIdentity = {
  email: string
  image: string | null
  name: string
}

function SidebarNavigation({ mobile = false }: { mobile?: boolean }) {
  const pathname = usePathname()

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center gap-2 border-b border-sidebar-border px-4">
        <span className="grid size-7 place-items-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
          <ShieldCheck className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-sidebar-foreground">
            Sarvakrit
          </p>
          <p className="text-xs text-muted-foreground">Administration</p>
        </div>
      </div>
      <nav aria-label="Admin navigation" className="flex-1 p-2">
        <Link
          className="flex h-8 items-center gap-2 rounded-md bg-sidebar-accent px-2.5 text-xs font-medium text-sidebar-accent-foreground"
          href="/admin/users"
          aria-current={pathname === "/admin/users" ? "page" : undefined}
        >
          <Users className="size-4" />
          Users
        </Link>
      </nav>
      <div className="border-t border-sidebar-border p-2">
        <Link
          className="flex h-8 items-center gap-2 rounded-md px-2.5 text-xs text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          href="/design"
        >
          <ArrowLeft className="size-4" />
          Back to Designer
        </Link>
      </div>
      {mobile && <div className="h-safe-area-inset-bottom" />}
    </div>
  )
}

export function AdminShell({
  children,
  user,
}: {
  children: ReactNode
  user: AdminIdentity
}) {
  const displayName = user.name.trim() || user.email
  const initial = displayName.charAt(0).toLocaleUpperCase()

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-56 border-r border-sidebar-border bg-sidebar md:block">
        <SidebarNavigation />
      </aside>
      <div className="min-h-dvh md:pl-56">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-panel/95 px-3 backdrop-blur sm:px-5">
          <Sheet>
            <SheetTrigger
              render={
                <Button
                  aria-label="Open admin navigation"
                  className="md:hidden"
                  size="icon-sm"
                  variant="ghost"
                />
              }
            >
              <Menu />
            </SheetTrigger>
            <SheetContent
              className="w-64 p-0"
              side="left"
              showCloseButton={false}
            >
              <SheetHeader className="sr-only">
                <SheetTitle>Admin navigation</SheetTitle>
                <SheetDescription>
                  Navigate the administration area.
                </SheetDescription>
              </SheetHeader>
              <SidebarNavigation mobile />
            </SheetContent>
          </Sheet>
          <Breadcrumb className="min-w-0 flex-1">
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbPage>Users</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <div className="flex min-w-0 items-center gap-2 border-l border-border pl-3">
            <Avatar className="size-7">
              <AvatarFallback>{initial}</AvatarFallback>
              {user.image ? <AvatarImage alt="" src={user.image} /> : null}
            </Avatar>
            <div className="hidden min-w-0 sm:block">
              <p className="max-w-44 truncate text-xs font-medium">
                {displayName}
              </p>
              <p className="max-w-44 truncate text-xs text-muted-foreground">
                {user.email}
              </p>
            </div>
          </div>
        </header>
        {children}
      </div>
    </div>
  )
}

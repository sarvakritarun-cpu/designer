"use client"

import Image from "next/image"
import Link from "next/link"
import { Menu, Monitor, Moon, Sun } from "lucide-react"

import { Button, buttonVariants } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@workspace/ui/components/sheet"

import { useTheme, type Theme } from "@/components/theme-provider"

const NAVIGATION = [
  { href: "#product", label: "Product" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#formats", label: "Formats" },
  { href: "#faq", label: "FAQ" },
] as const

const THEME_OPTIONS = [
  { icon: Sun, label: "Light", value: "light" },
  { icon: Moon, label: "Dark", value: "dark" },
  { icon: Monitor, label: "System", value: "system" },
] as const

function MarketingThemeMenu() {
  const { setTheme, theme } = useTheme()
  const selected =
    THEME_OPTIONS.find((option) => option.value === theme) ?? THEME_OPTIONS[2]
  const SelectedIcon = selected.icon

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Theme: ${selected.label}`}
        render={<Button size="icon-lg" type="button" variant="ghost" />}
      >
        <SelectedIcon />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40" sideOffset={8}>
        <DropdownMenuRadioGroup
          onValueChange={(value) => setTheme(value as Theme)}
          value={theme}
        >
          <DropdownMenuLabel>Appearance</DropdownMenuLabel>
          {THEME_OPTIONS.map((option) => {
            const Icon = option.icon
            return (
              <DropdownMenuRadioItem key={option.value} value={option.value}>
                <Icon />
                {option.label}
              </DropdownMenuRadioItem>
            )
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function MarketingHeader({
  isAuthenticated,
}: {
  isAuthenticated: boolean
}) {
  return (
    <header className="sticky top-0 z-50 border-b border-marketing-hairline bg-background/82 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-5 sm:px-8">
        <Link
          aria-label="Sarvakrit Designer home"
          className="flex items-center gap-2.5"
          href="/"
        >
          <Image
            alt=""
            aria-hidden="true"
            className="size-8 rounded-lg"
            height={32}
            src="/logo.png"
            width={32}
          />
          <span className="font-marketing text-sm font-semibold tracking-tight">
            Sarvakrit Designer
          </span>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 lg:flex"
        >
          {NAVIGATION.map((item) => (
            <Link
              className="font-marketing text-sm text-muted-foreground transition-colors hover:text-foreground"
              href={item.href}
              key={item.href}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <MarketingThemeMenu />
          {!isAuthenticated ? (
            <Link
              className={buttonVariants({
                size: "marketing",
                variant: "ghost",
              })}
              href="/sign-in"
            >
              Sign in
            </Link>
          ) : null}
          <Link
            className={buttonVariants({ size: "marketing-pill" })}
            href="/design"
          >
            {isAuthenticated ? "Open Designer" : "Start designing"}
          </Link>
        </div>

        <div className="flex items-center gap-1 lg:hidden">
          <MarketingThemeMenu />
          <Sheet>
            <SheetTrigger
              aria-label="Open navigation"
              render={<Button size="icon-lg" type="button" variant="ghost" />}
            >
              <Menu />
            </SheetTrigger>
            <SheetContent className="w-[min(88vw,24rem)]" side="right">
              <SheetHeader>
                <SheetTitle>Sarvakrit Designer</SheetTitle>
                <SheetDescription>
                  Your AI graphic designer for thumbnails, social posts, and
                  ads.
                </SheetDescription>
              </SheetHeader>
              <nav
                aria-label="Mobile navigation"
                className="flex flex-col gap-1 px-4"
              >
                {NAVIGATION.map((item) => (
                  <SheetClose
                    key={item.href}
                    render={
                      <Link
                        className="rounded-lg px-3 py-3 font-marketing text-base text-foreground hover:bg-muted"
                        href={item.href}
                      />
                    }
                  >
                    {item.label}
                  </SheetClose>
                ))}
              </nav>
              <div className="mt-auto flex flex-col gap-2 p-6">
                {!isAuthenticated ? (
                  <SheetClose
                    render={
                      <Link
                        className={buttonVariants({
                          size: "marketing",
                          variant: "outline",
                        })}
                        href="/sign-in"
                      />
                    }
                  >
                    Sign in
                  </SheetClose>
                ) : null}
                <SheetClose
                  render={
                    <Link
                      className={buttonVariants({ size: "marketing" })}
                      href="/design"
                    />
                  }
                >
                  {isAuthenticated ? "Open Designer" : "Start designing"}
                </SheetClose>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  )
}

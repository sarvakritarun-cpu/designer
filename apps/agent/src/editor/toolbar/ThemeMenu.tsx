import { Monitor, Moon, Sun } from "lucide-react"

import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@workspace/ui/components/tooltip"
import { useTheme, type Theme } from "@/components/theme-provider"

const THEME_OPTIONS = [
  { icon: Sun, label: "Light", value: "light" },
  { icon: Moon, label: "Dark", value: "dark" },
  { icon: Monitor, label: "System", value: "system" },
] as const

export function ThemeMenu() {
  const { setTheme, theme } = useTheme()
  const activeOption =
    THEME_OPTIONS.find((option) => option.value === theme) ?? THEME_OPTIONS[2]
  const ActiveIcon = activeOption.icon

  return (
    <DropdownMenu>
      <Tooltip withProvider={false}>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              aria-label={`Theme: ${activeOption.label}`}
              render={
                <Button
                  data-testid="theme-menu-trigger"
                  size="icon-sm"
                  type="button"
                  variant="ghost"
                />
              }
            >
              <ActiveIcon />
            </DropdownMenuTrigger>
          }
        />
        <TooltipContent>{`Theme: ${activeOption.label}`}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent
        align="end"
        className="w-44 rounded-lg border border-border bg-popover shadow-lg"
        data-testid="theme-menu"
        sideOffset={8}
      >
        <DropdownMenuRadioGroup
          onValueChange={(value) => {
            requestAnimationFrame(() => setTheme(value as Theme))
          }}
          value={theme}
        >
          <DropdownMenuLabel>Appearance</DropdownMenuLabel>
          {THEME_OPTIONS.map((option) => {
            const Icon = option.icon

            return (
              <DropdownMenuRadioItem
                className="rounded-md text-xs"
                key={option.value}
                value={option.value}
              >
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

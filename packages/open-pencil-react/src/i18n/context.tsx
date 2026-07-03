import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react"

import {
  commandMessageDefaults,
  menuMessageDefaults,
  panelMessageDefaults,
  toolMessageDefaults,
  type CommandMessages,
  type MenuMessages,
  type OpenPencilMessageOverrides,
  type PanelMessages,
  type ToolMessages,
} from "./messages"

export const AVAILABLE_LOCALES = ["en"] as const
export type Locale = (typeof AVAILABLE_LOCALES)[number] | (string & {})

export type OpenPencilI18nContextValue = {
  commands: CommandMessages
  menu: MenuMessages
  panels: PanelMessages
  tools: ToolMessages
  locale: Locale
  availableLocales: readonly Locale[]
  localeLabels: Record<string, string>
  setLocale: (locale: Locale) => void
}

export type OpenPencilI18nProviderProps = {
  availableLocales?: readonly Locale[]
  children: ReactNode
  locale?: Locale
  localeLabels?: Record<string, string>
  messages?: OpenPencilMessageOverrides
  onLocaleChange?: (locale: Locale) => void
}

const defaultI18n: OpenPencilI18nContextValue = {
  commands: commandMessageDefaults,
  menu: menuMessageDefaults,
  panels: panelMessageDefaults,
  tools: toolMessageDefaults,
  locale: "en",
  availableLocales: AVAILABLE_LOCALES,
  localeLabels: { en: "English" },
  setLocale: () => {},
}

const OpenPencilI18nContext =
  createContext<OpenPencilI18nContextValue>(defaultI18n)

export function OpenPencilI18nProvider({
  availableLocales = AVAILABLE_LOCALES,
  children,
  locale,
  localeLabels,
  messages,
  onLocaleChange,
}: OpenPencilI18nProviderProps) {
  const [internalLocale, setInternalLocale] = useState<Locale>(
    locale ?? defaultI18n.locale
  )
  const activeLocale = locale ?? internalLocale

  const value = useMemo<OpenPencilI18nContextValue>(
    () => ({
      commands: {
        ...commandMessageDefaults,
        ...messages?.commands,
      },
      menu: {
        ...menuMessageDefaults,
        ...messages?.menu,
      },
      panels: {
        ...panelMessageDefaults,
        ...messages?.panels,
      },
      tools: {
        ...toolMessageDefaults,
        ...messages?.tools,
      },
      locale: activeLocale,
      availableLocales,
      localeLabels: {
        ...defaultI18n.localeLabels,
        ...localeLabels,
      },
      setLocale(nextLocale) {
        setInternalLocale(nextLocale)
        onLocaleChange?.(nextLocale)
      },
    }),
    [activeLocale, availableLocales, localeLabels, messages, onLocaleChange]
  )

  return (
    <OpenPencilI18nContext.Provider value={value}>
      {children}
    </OpenPencilI18nContext.Provider>
  )
}

export function useI18n() {
  return useContext(OpenPencilI18nContext)
}

export function useCommandMessages() {
  return useI18n().commands
}

export function useMenuMessages() {
  return useI18n().menu
}

export function usePanelMessages() {
  return useI18n().panels
}

export function useToolMessages() {
  return useI18n().tools
}

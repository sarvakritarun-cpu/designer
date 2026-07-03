import { useCallback, useEffect, useMemo, useState } from "react"

import type { FontFamilyOption } from "@open-pencil/core/text"

export type FontAccessState = "denied" | "granted" | "prompt" | "unsupported"
export type { FontFamilyOption, FontFamilySource } from "@open-pencil/core/text"

export type FontAccessController = {
  load: () => Promise<string[] | FontFamilyOption[]>
  state: () => FontAccessState
}

export type UseFontPickerOptions = {
  defaultOpen?: boolean
  listFamilies: () => Promise<string[] | FontFamilyOption[]>
  localFontAccess?: FontAccessController
  onOpenChange?: (open: boolean) => void
  onSelect?: (family: string) => void
  open?: boolean
  value: string
}

function normalizeOptions(items: string[] | FontFamilyOption[]) {
  return items.map((item) =>
    typeof item === "string" ? { family: item, source: "local" as const } : item
  )
}

function includesFont(option: FontFamilyOption, searchTerm: string) {
  return option.family
    .toLocaleLowerCase()
    .includes(searchTerm.trim().toLocaleLowerCase())
}

export function useFontPicker({
  defaultOpen = false,
  listFamilies,
  localFontAccess,
  onOpenChange,
  onSelect,
  open,
  value,
}: UseFontPickerOptions) {
  const [families, setFamilies] = useState<FontFamilyOption[]>([])
  const [internalOpen, setInternalOpen] = useState(defaultOpen)
  const [loading, setLoading] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const [accessState, setAccessState] = useState<FontAccessState>(
    localFontAccess?.state() ?? "granted"
  )
  const activeOpen = open ?? internalOpen

  const filtered = useMemo(() => {
    if (!searchTerm.trim()) {
      return families
    }
    return families.filter((option) => includesFont(option, searchTerm))
  }, [families, searchTerm])

  const setOpen = useCallback(
    (nextOpen: boolean) => {
      if (open === undefined) {
        setInternalOpen(nextOpen)
      }
      onOpenChange?.(nextOpen)
    },
    [onOpenChange, open]
  )

  const loadFamilies = useCallback(async () => {
    if (families.length > 0 || loading) {
      return
    }
    setLoading(true)
    try {
      setFamilies(normalizeOptions(await listFamilies()))
      setAccessState(localFontAccess?.state() ?? "granted")
    } finally {
      setLoading(false)
    }
  }, [families.length, listFamilies, loading, localFontAccess])

  const requestAccess = useCallback(async () => {
    if (!localFontAccess || loading) {
      return
    }
    setLoading(true)
    try {
      setFamilies(normalizeOptions(await localFontAccess.load()))
      setAccessState(localFontAccess.state())
    } finally {
      setLoading(false)
    }
  }, [loading, localFontAccess])

  const select = useCallback(
    (family: string) => {
      onSelect?.(family)
      setOpen(false)
    },
    [onSelect, setOpen]
  )

  useEffect(() => {
    if (!activeOpen) {
      return
    }

    setSearchTerm("")
    const nextAccessState = localFontAccess?.state() ?? "granted"
    setAccessState(nextAccessState)

    if (nextAccessState === "prompt") {
      void requestAccess()
      return
    }
    if (nextAccessState === "granted") {
      void loadFamilies()
    }
  }, [activeOpen, loadFamilies, localFontAccess, requestAccess])

  return {
    accessState,
    families,
    filtered,
    loading,
    open: activeOpen,
    searchTerm,
    value,
    actions: {
      close: () => setOpen(false),
      loadFamilies,
      open: () => setOpen(true),
      requestAccess,
      select,
      setOpen,
      setSearchTerm,
      toggle: () => setOpen(!activeOpen),
    },
  }
}

import { useMemo, type ReactNode } from "react"

import type { SceneNode } from "@open-pencil/core/scene-graph"

import { usePageList } from "./usePageList"

export type PageListActions = {
  add: (name?: string) => string
  delete: (pageId: string) => void
  move: (pageId: string, index: number) => void
  rename: (pageId: string, name: string) => void
  switch: (pageId: string) => Promise<void>
}

export type PageListRenderProps = {
  actions: PageListActions
  currentPageId: string
  isDivider: (page: Pick<SceneNode, "childIds" | "name">) => boolean
  pages: SceneNode[]
}

export type PageListRootProps = {
  children: (props: PageListRenderProps) => ReactNode
  dividerPattern?: RegExp
  onAdd?: () => void
  onDelete?: (pageId: string) => void
  onMove?: (pageId: string, index: number) => void
  onRename?: (pageId: string, name: string) => void
  onSwitch?: (pageId: string) => void
}

export function PageListRoot({
  children,
  dividerPattern = /^[-–—*\s]+$/,
  onAdd,
  onDelete,
  onMove,
  onRename,
  onSwitch,
}: PageListRootProps) {
  const {
    addPage,
    currentPageId,
    deletePage,
    movePage,
    pages,
    renamePage,
    switchPage,
  } = usePageList()

  const actions = useMemo<PageListActions>(
    () => ({
      add(name?: string) {
        const id = addPage(name)
        onAdd?.()
        return id
      },
      delete(pageId: string) {
        deletePage(pageId)
        onDelete?.(pageId)
      },
      move(pageId: string, index: number) {
        movePage(pageId, index)
        onMove?.(pageId, index)
      },
      rename(pageId: string, name: string) {
        renamePage(pageId, name)
        onRename?.(pageId, name)
      },
      switch(pageId: string) {
        onSwitch?.(pageId)
        return switchPage(pageId)
      },
    }),
    [
      addPage,
      deletePage,
      movePage,
      onAdd,
      onDelete,
      onMove,
      onRename,
      onSwitch,
      renamePage,
      switchPage,
    ]
  )

  function isDivider(page: Pick<SceneNode, "childIds" | "name">) {
    return page.childIds.length === 0 && dividerPattern.test(page.name)
  }

  return children({ actions, currentPageId, isDivider, pages })
}

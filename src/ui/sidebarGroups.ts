import { useCallback, useEffect, useState } from 'react'

export const COLLAPSED_GROUPS_KEY = 'dsh-workspace-browser.collapsed-groups.v1'

export function groupKey(workspaceId?: string): string {
  return workspaceId === undefined ? 'unowned' : `workspace:${workspaceId}`
}

function readCollapsed(): Set<string> {
  try {
    const keys: unknown = JSON.parse(window.localStorage.getItem(COLLAPSED_GROUPS_KEY) ?? '[]')
    if (Array.isArray(keys)) return new Set(keys.filter((key) => typeof key === 'string'))
  } catch {
    // Blocked storage or corrupt JSON: start expanded.
  }
  return new Set()
}

export function useCollapsedGroups(): {
  collapsed: ReadonlySet<string>
  fold: (key: string, value: boolean) => void
} {
  const [collapsed, setCollapsed] = useState(readCollapsed)
  useEffect(() => {
    try {
      window.localStorage.setItem(COLLAPSED_GROUPS_KEY, JSON.stringify([...collapsed]))
    } catch {
      // Folding still works in memory.
    }
  }, [collapsed])
  const fold = useCallback((key: string, value: boolean) => setCollapsed((previous) => {
    if (value === previous.has(key)) return previous
    const next = new Set(previous)
    if (value) next.add(key)
    else next.delete(key)
    return next
  }), [])
  return { collapsed, fold }
}

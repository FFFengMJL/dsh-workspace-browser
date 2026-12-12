import { useCallback, useEffect, useRef, useState } from 'react'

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
  fold: (key: string | readonly string[], value: boolean) => void
} {
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const local = useRef<Set<string> | null>(null)
  useEffect(() => {
    const refresh = (event: StorageEvent) => {
      if (event.key !== null && event.key !== COLLAPSED_GROUPS_KEY) return
      if (!local.current) setCollapsed(readCollapsed())
    }
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [])
  const fold = useCallback((keys: string | readonly string[], value: boolean) => {
    // Rebase the single change on storage even if a sibling tab's event is still queued.
    const next = new Set(local.current ?? readCollapsed())
    for (const key of typeof keys === 'string' ? [keys] : keys) {
      if (value) next.add(key)
      else next.delete(key)
    }
    try {
      window.localStorage.setItem(COLLAPSED_GROUPS_KEY, JSON.stringify([...next]))
      local.current = null
    } catch {
      local.current = next
    }
    setCollapsed(next)
  }, [])
  return { collapsed, fold }
}

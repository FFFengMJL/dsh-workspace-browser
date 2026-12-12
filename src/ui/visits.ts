import { useSyncExternalStore } from 'react'
import { parseOpenedSessionIds } from '../logic.js'

/** MRU order is independent of manual shortcuts. Never persist titles or paths. */
export const VISITS_KEY = 'dsh-workspace-browser.visits.v1'

let ids: readonly string[] = []
// Only replay visits that failed to persist, not the stale history behind them.
let pending: readonly string[] = []
const listeners = new Set<() => void>()

function read(): readonly string[] | undefined {
  try {
    const stored = parseOpenedSessionIds(window.localStorage.getItem(VISITS_KEY))
    return pending.length ? [...new Set([...pending, ...stored])] : stored
  } catch {
    return undefined
  }
}

function publish(next: readonly string[]): void {
  if (ids.length === next.length && ids.every((id, index) => id === next[index])) return
  ids = next
  for (const notify of listeners) notify()
}

function onStorage(event: StorageEvent): void {
  if (event.key !== VISITS_KEY && event.key !== null) return
  // Read the live local value rather than applying stale or sessionStorage payloads.
  publish(read() ?? ids)
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify)
  if (listeners.size === 1) {
    window.addEventListener('storage', onStorage)
    // A different tab may have navigated while the panel was unmounted.
    publish(read() ?? ids)
  }
  return () => {
    listeners.delete(notify)
    if (!listeners.size) window.removeEventListener('storage', onStorage)
  }
}

const snapshot = () => ids

export function useVisitIds(): readonly string[] {
  return useSyncExternalStore(subscribe, snapshot, snapshot)
}

/** Called only for a confirmed entry with a complete, ready catalog. */
export function recordVisit(id: string, initial: boolean, catalog: ReadonlySet<string>): void {
  if (typeof window === 'undefined') return
  const merged = read()
  const latest = merged ?? ids
  // Restoring an old tab must not promote its current session over another tab's visits.
  if (initial && latest.length) {
    publish(latest)
    return
  }
  const next = [id, ...latest.filter(previous => previous !== id && catalog.has(previous))]
  pending = [id, ...pending.filter(previous => previous !== id && catalog.has(previous))]
  // Never replace a history we couldn't read. Retry on the next confirmed entry.
  if (merged) {
    try {
      window.localStorage.setItem(VISITS_KEY, JSON.stringify(next))
      pending = []
    } catch {
      // Keep pending visits ahead of future updates from other tabs.
    }
  }
  publish(next)
}

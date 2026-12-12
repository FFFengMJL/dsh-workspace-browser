import { useSyncExternalStore } from 'react'
import { parseOpenedSessionIds } from '../logic.js'

/** MRU order is independent of manual shortcuts. Never persist titles or paths. */
export const VISITS_KEY = 'dsh-workspace-browser.visits.v1'

let ids: readonly string[] = []
let memoryOnly = false
const listeners = new Set<() => void>()

function read(): readonly string[] {
  try {
    return parseOpenedSessionIds(window.localStorage.getItem(VISITS_KEY))
  } catch {
    return ids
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
  if (!memoryOnly) publish(read())
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify)
  if (listeners.size === 1) {
    window.addEventListener('storage', onStorage)
    // A different tab may have navigated while the panel was unmounted.
    if (!memoryOnly) publish(read())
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
  const latest = memoryOnly ? ids : read()
  // Restoring an old tab must not promote its current session over another tab's visits.
  if (initial && latest.length) {
    publish(latest)
    return
  }
  const next = [id, ...latest.filter(previous => previous !== id && catalog.has(previous))]
  try {
    window.localStorage.setItem(VISITS_KEY, JSON.stringify(next))
    memoryOnly = false
  } catch {
    // Do not compose subsequent changes on a stale readable value after a quota failure.
    memoryOnly = true
  }
  publish(next)
}

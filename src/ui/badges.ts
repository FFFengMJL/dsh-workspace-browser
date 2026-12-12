import { sessionBadgeState } from '../logic.js'
import type { PluginRuntime, SessionCatalogSnapshot } from './runtime.js'

type Statuses = ReturnType<PluginRuntime['uiSession']['sessionStatus']['getSnapshot']>

/** Pass counted rows only for aggregation: don't count a visible child through its parent too. */
export function badgeFor(
  id: string,
  snapshot: SessionCatalogSnapshot,
  statuses: Statuses,
  counted?: ReadonlySet<string>,
): ReturnType<typeof sessionBadgeState> {
  const status = (key: string) => statuses.get(key as Parameters<Statuses['get']>[0])
  const children = snapshot.projectionsBySession?.[id]?.values?.subagentCatalog
  const runningChild = children?.some(child => !counted?.has(child.id) &&
    (status(child.id)?.running ?? snapshot.byId?.[child.id]?.running) === true)
  return sessionBadgeState(status(id), snapshot.byId?.[id]?.running ?? false, runningChild)
}

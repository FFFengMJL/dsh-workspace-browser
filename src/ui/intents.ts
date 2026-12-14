/**
 * One-shot intents between the compact sidebar entry and the panel.
 *
 * The sidebar can ask the panel to start the add-workspace picker, but the two
 * are separate registrations: the panel is mounted asynchronously by the
 * layout service, so a request made just before its mount must survive until
 * the panel subscribes. A listener-less request is therefore held as pending
 * instead of being dropped.
 */
type IntentListener = () => void

let pendingFilter = false
const filterListeners = new Set<IntentListener>()

export function requestPending(): void {
  pendingWorkspace = undefined
  if (!filterListeners.size) pendingFilter = true
  for (const listener of filterListeners) listener()
}

export function onPendingRequest(listener: IntentListener): () => void {
  filterListeners.add(listener)
  if (pendingFilter) {
    pendingFilter = false
    listener()
  }
  return () => { filterListeners.delete(listener) }
}

let pendingWorkspace: string | undefined
type WorkspaceListener = (id: string) => void
const workspaceListeners = new Set<WorkspaceListener>()

export function requestWorkspace(id: string): void {
  pendingFilter = false
  if (!workspaceListeners.size) pendingWorkspace = id
  for (const listener of workspaceListeners) listener(id)
}

export function onWorkspaceRequest(listener: WorkspaceListener): () => void {
  workspaceListeners.add(listener)
  if (pendingWorkspace !== undefined) {
    const id = pendingWorkspace
    pendingWorkspace = undefined
    listener(id)
  }
  return () => { workspaceListeners.delete(listener) }
}

let pendingAddWorkspace = false
const addWorkspaceListeners = new Set<IntentListener>()

/** Ask the panel to start the add-workspace picker as soon as it can. */
export function requestAddWorkspace(): void {
  if (addWorkspaceListeners.size === 0) {
    pendingAddWorkspace = true
    return
  }
  for (const listener of [...addWorkspaceListeners]) listener()
}

/** Take a request that arrived before the panel could listen. */
export function consumeAddWorkspaceIntent(): boolean {
  const pending = pendingAddWorkspace
  pendingAddWorkspace = false
  return pending
}

/** Listen for new requests; returns an unsubscribe function. */
export function onAddWorkspaceRequest(listener: IntentListener): () => void {
  addWorkspaceListeners.add(listener)
  return () => { addWorkspaceListeners.delete(listener) }
}

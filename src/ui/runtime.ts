/**
 * Narrow adapter between the DSH client services and this plugin's UI.
 *
 * Why this file exists: the plugin is loaded through Cordis slots, so its
 * runtime context is resolved dynamically. Everything the browser needs is
 * described here as a small port with plain string ids, and the single cast
 * from the host context to these ports lives in the plugin entry
 * (`client.tsx`). Views therefore depend only on this port, which keeps the
 * rendering code free of `any` and of host package internals.
 *
 * Ids are branded strings in the host API (`SessionId`, `WorkspaceId`). The
 * browser only passes them through as opaque keys, so the ports use `string`
 * and never inspect their contents.
 */
import { useCallback, useSyncExternalStore, type KeyboardEvent, type MouseEvent } from 'react'
import type { SessionStatusSnapshot } from '@deepseek-ai/dsh-client-ui-session-status/client'
import type { SessionRecord, SessionSelection, WorkspaceRecord } from '../logic.js'
import { PANEL_ID } from '../panel.js'

/**
 * Observable snapshot source: the shape `useSyncExternalStore` needs.
 *
 * The host stores return identity-stable snapshots, so `getSnapshot()` may be
 * called on every render.
 */
export interface Source<T> {
  getSnapshot(): T
  subscribe(listener: () => void): () => void
}

/**
 * Session target captured by a row's menu gesture.
 *
 * DSH 0.2.2 supplies `useContextMenu` to every slot component's standard
 * props. This plugin narrows the surface to the one target family it binds so
 * it does not depend on the host's context-menu package at build time; the
 * host still owns the popup, permission checks, and action implementations.
 */
export interface SessionMenuTarget {
  readonly kind: 'session'
  readonly value: {
    readonly sessionId: string
    readonly displayTitle: string
  }
}

/** Keyboard and pointer handlers returned by the host's menu bindings. */
export interface ContextMenuTriggerProps {
  readonly tabIndex?: number
  readonly onContextMenu?: (event: MouseEvent<HTMLElement>) => void
  readonly onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void
}

/** The `getTriggerProps` slice of the host's menu bindings this plugin uses. */
export interface ContextMenuBindings {
  getTriggerProps(
    target: SessionMenuTarget | (() => SessionMenuTarget) | undefined,
    handlers?: ContextMenuTriggerProps,
  ): ContextMenuTriggerProps
}

/**
 * Slot-standard menu hook; absent on hosts that predate the shared menu, so
 * the compact tree must keep working without it.
 */
export type UseContextMenu = () => ContextMenuBindings

/** Workspace catalog projection (`ctx.workspaces.list`). */
export interface WorkspaceCatalogSnapshot {
  readonly items?: readonly WorkspaceRecord[]
  /** Registry-global archive set, independent of workspace membership. */
  readonly archivedSessionIds?: readonly string[]
  /** Registry-global pin set, most recently pinned first. */
  readonly pinnedSessionIds?: readonly string[]
  readonly state?: 'idle' | 'loading' | 'error'
  /**
   * Monotone list-arrival lifecycle. `ready` proves the catalog is complete,
   * which is what the picker needs before treating an empty list as "no
   * workspaces" and offering the add flow.
   */
  readonly phase?: 'pending' | 'ready'
}

/**
 * One session row exactly as the Host projects it into `ctx.sessions.list`.
 *
 * The pure logic model (`SessionRecord` in `logic.ts`) stays host-agnostic, so
 * host-only bookkeeping is declared here, at the adapter boundary, and never
 * leaks into the filtering rules. Two Host facts matter to this panel:
 *
 * - `blank` means "no turn has started". It does **not** mean "no draft": an
 *   unsent message can live in a blank session, which is why DSH keeps the
 *   identity around instead of discarding it.
 * - `retainedBy` counts local holders (the main conversation view and others).
 *   It is a UI retention counter, never conversation content.
 */
export interface HostSessionRow extends SessionRecord {
  /** Local holder counts keyed by purpose; `mainView` marks the open session. */
  readonly retainedBy?: Readonly<Record<string, number>>
}

/** Session catalog projection (`ctx.sessions.list`); metadata only. */
export interface SessionCatalogSnapshot {
  /** Host list order; every id has a matching `byId` row when phase is ready. */
  readonly ids?: readonly string[]
  readonly byId?: Readonly<Record<string, HostSessionRow>>
  /** Public Session Controller baseline lifecycle; only `ready` proves catalog completeness. */
  readonly phase?: 'pending' | 'ready'
  /** Direct-child projection, when public catalog metadata has materialized it. */
  readonly projectionsBySession?: Readonly<Record<string, {
    readonly values?: { readonly subagentCatalog?: readonly { readonly id: string }[] }
  }>>
}

/**
 * Read what the catalog says about the session currently open.
 *
 * Mirrors the Host's own rule (`mainView` retention > 0, first match in list
 * order), so lists derived here agree with the native session tree.
 *
 * Holder metadata is trusted only when it is complete. The installed Host
 * writes `retainedBy` on every row (it falls back to an empty holder map, not
 * to omission), but that is an implementation detail of one version, not a
 * contract: a truncated or re-synthesized snapshot could carry the field on
 * some rows only. A missing field on the row that happens to be the open draft
 * would then read as "nothing is open" and hide that draft.
 *
 * The whole list therefore decides `known`, and any unreadable row downgrades
 * the result to "unknown" — even when a holder was already seen, because the
 * caller must not act on a snapshot we could only read halfway.
 */
export function readSessionSelection(
  ids: readonly string[],
  byId: Readonly<Record<string, HostSessionRow>>,
): SessionSelection {
  if (ids.length === 0) return { known: false }
  let currentSessionId: string | undefined
  for (const id of ids) {
    const row = byId[id]
    if (!row || row.retainedBy === undefined) return { known: false }
    // First positive match in list order, the same row the Host picks.
    if (currentSessionId === undefined && (row.retainedBy.mainView ?? 0) > 0) currentSessionId = id
  }
  return { currentSessionId, known: true }
}

/** Map structured refusals, retaining the older flattened error fallback. */
const WORKSPACE_FAILURE_TEXT: Readonly<Record<string, string>> = {
  'workspace/name-conflict': '该名称已被其他工作区使用，请换一个。',
  'gateway/bad-request': '工作区名称不能为空。',
  'workspace/not-found': '该工作区已不存在，可能已在其他地方被删除。',
  'workspace/invalid-path': '该路径在运行 DSH 的主机上不是一个可用的目录，请检查路径是否存在、是否可读。',
}

export function workspaceFailureMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error)
  const structured = (error as { rpcError?: { code?: unknown } } | null)?.rpcError?.code
  const code = typeof structured === 'string' ? structured : /^workspace [a-z ]+ failed: ([^:\s]+):/.exec(raw)?.[1]
  return (code !== undefined ? WORKSPACE_FAILURE_TEXT[code] : undefined) ?? raw
}

/** One directory row returned by the Host directory picker. */
export interface DirectoryEntryInfo {
  readonly name: string
  readonly path: string
  /** Host marks dot-directories and similar hidden entries. */
  readonly hidden?: boolean
}

/** One Host directory listing, reduced to what the add dialog renders. */
export interface DirectoryListingInfo {
  readonly path: string
  /** Host home directory, used as the browse starting point. */
  readonly home?: string
  readonly crumbs: readonly DirectoryEntryInfo[]
  readonly entries: readonly DirectoryEntryInfo[]
  /** The Host stopped listing early; the view must say so. */
  readonly truncated: boolean
}

/**
 * Normalize an untrusted directory listing.
 *
 * The listing crosses the remote transport, so a malformed row must be
 * dropped rather than crash the dialog; only identity fields are kept.
 */
export function normalizeDirectoryListing(raw: unknown): DirectoryListingInfo {
  const record = raw !== null && typeof raw === 'object' ? raw as Record<string, unknown> : {}
  const entry = (value: unknown): DirectoryEntryInfo | null => {
    if (value === null || typeof value !== 'object') return null
    const item = value as Record<string, unknown>
    if (typeof item.name !== 'string' || typeof item.path !== 'string') return null
    return item.hidden === true
      ? { name: item.name, path: item.path, hidden: true }
      : { name: item.name, path: item.path }
  }
  const entries = (value: unknown): DirectoryEntryInfo[] => Array.isArray(value)
    ? value.map(entry).filter((item): item is DirectoryEntryInfo => item !== null)
    : []
  return {
    path: typeof record.path === 'string' ? record.path : '',
    home: typeof record.home === 'string' ? record.home : undefined,
    crumbs: entries(record.crumbs),
    entries: entries(record.entries),
    truncated: record.truncated === true,
  }
}

/** User-facing text for a refused directory listing. */
const DIRECTORY_FAILURE_TEXT: Readonly<Record<string, string>> = {
  'directory-picker/unavailable': '当前 DSH 运行环境未启用应用内目录浏览，请直接输入主机上的绝对目录路径。',
  'directory-picker/unreadable': '无法读取该主机目录，请检查路径及权限。',
  'directory-picker/exists': '该目录下已有同名文件或文件夹。',
  'directory-picker/create-failed': '无法新建文件夹，请检查名称和写入权限。',
  'directory-picker/not-found': '该目录不存在或无法访问。',
  'directory-picker/not-a-directory': '该路径不是目录。',
  'directory-picker/denied': '没有读取该目录的权限。',
}

/**
 * Recover a friendly directory-browse message from a structured refusal.
 *
 * The client wraps a failed listing in `DirectoryBrowseError`, whose
 * `rpcError.code` is the only stable part; an unrecognized shape falls back to
 * the transport text instead of inventing a cause.
 */
export function directoryFailureMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error)
  const code = (error as { rpcError?: { code?: unknown } } | null | undefined)?.rpcError?.code
  return (typeof code === 'string' ? DIRECTORY_FAILURE_TEXT[code] : undefined) ?? raw
}

/**
 * User-facing text for the fallback after a chooser refusal.
 *
 * The client flattens the structured pick refusal into one string before this
 * plugin sees it, so the message cannot claim the backend is browse-only
 * without guessing from text. It says what was tried instead: the add dialog
 * opens ready to list the Host's directories, which is the path that works
 * under a browse composition, and manual entry stays available either way.
 */
export function chooserFallbackMessage(reason: string): string {
  return `系统目录选择器不可用：${reason}。已尝试改用应用内浏览运行 DSH 的主机目录；也可直接输入绝对路径。`
}

/**
 * Navigation and session actions owned by the workspace UI service.
 *
 * These are the plugin's only mutations of DSH state; they call public client
 * services and never rewrite session logs directly.
 */
export interface WorkspaceActions {
  /** Open the desktop shell's or the DSH Host's directory chooser; null means cancelled. */
  pickDirectory(): Promise<string | null>
  /** Open a known session in the native conversation view. */
  openSession(sessionId: string): void
  /** Open (or reuse) a blank session in a workspace. */
  startSession(workspaceId?: string): void
  archiveSession(sessionId: string, options?: { readonly stopActivity?: boolean }): Promise<void>
  unarchiveSession(sessionId: string): Promise<void>
  pinSession(sessionId: string): Promise<void>
  unpinSession(sessionId: string): Promise<void>
  /** @returns the created child session id. */
  forkSession(sessionId: string): Promise<string>
  createDirectory?(parent: string, name: string): Promise<string>
  /**
   * List one Host directory level for the add-workspace dialog.
   *
   * The Host backend decides whether this is available; a native-only
   * composition refuses with `directory-picker/unavailable`, which the caller
   * surfaces while keeping the manual path field usable.
   */
  listDirectory(path?: string, signal?: AbortSignal): Promise<DirectoryListingInfo>
}

/** The desktop shell's optional override of the Host directory chooser. */
interface DesktopDirectoryPicker {
  pick(): Promise<unknown>
}

/**
 * Build the chooser call shared by the panel and the enhanced picker.
 *
 * The official native flow reads the optional desktop bridge once when it
 * installs. Here the read happens on every call, so both plugin surfaces keep
 * agreeing when a shell installs or replaces the bridge after plugin load. A
 * bridge without a callable `pick` (including a null/undefined global) falls
 * back to the Host's composed picker.
 */
export function createDirectoryPicker(ui: WorkspaceActions): () => Promise<string | null> {
  return async () => {
    const desktop = (globalThis as typeof globalThis & {
      __DSH_DIRECTORY_PICKER__?: DesktopDirectoryPicker | null
    }).__DSH_DIRECTORY_PICKER__
    if (desktop == null || typeof desktop.pick !== 'function') return ui.pickDirectory()
    // Method call preserves the receiver, so a class-based bridge can read its
    // own state instead of being invoked as a detached function.
    const picked: unknown = await desktop.pick()
    if (picked === null) return null
    if (typeof picked === 'string' && picked.trim() !== '') return picked
    // `undefined`, a blank string, or a non-string is a broken bridge, not a
    // cancellation. Treating it as cancel would make the button do nothing
    // with no explanation, so surface it as the failure it is.
    throw new Error('桌面目录选择器返回了无效的目录路径。')
  }
}

/** Registry mutations: manual order plus the workspace's own registration. */
export interface WorkspaceRegistryActions {
  insertBefore(workspaceId: string, beforeWorkspaceId?: string): Promise<void>
  /**
   * Register an existing Host directory.
   *
   * Path canonicalization, existence, permissions and repeat-path resolution
   * are Host decisions; the returned row is the authoritative workspace.
   */
  create(path: string): Promise<WorkspaceRecord>
  /** Rename through the public client service; throws a user-facing error on refusal. */
  rename(workspaceId: string, title: string): Promise<void>
  /** Remove the registration only; DSH keeps the directory and every session log. */
  delete(workspaceId: string): Promise<void>
}

interface EnvironmentRow {
  readonly environmentId: string
  readonly resources: readonly { readonly kind: string; readonly path: string }[]
}

interface MenuPoint { x: number; y: number }

export interface PluginRuntime {
  contextMenus?: {
    open(target: { kind: 'workspace'; value: { workspaceId: string; path: string; displayTitle: string } }, point: MenuPoint): void
  }
  slots: {
    inject(name: string, factory: () => unknown): void
    register(options: Record<string, unknown>, component: unknown): unknown
  }
  workspaces: {
    list: Source<WorkspaceCatalogSnapshot>
    environments?: Source<readonly EnvironmentRow[]>
    unavailableDirectories?: Source<ReadonlySet<string>>
    insertBefore(workspaceId: string, beforeWorkspaceId?: string): Promise<void>
    create(input: { path: string }): Promise<{
      readonly workspaceId: string
      readonly title: string
      readonly path: string
      readonly sessionIds?: readonly string[]
    }>
    /** Return value is unused: the client service merges the row itself. */
    rename(workspaceId: string, title: string): Promise<unknown>
    delete(workspaceId: string): Promise<void>
  }
  sessions: {
    list: Source<SessionCatalogSnapshot>
  }
  uiWorkspace: WorkspaceActions
  uiSession: {
    readonly sessionStatus: Source<SessionStatusSnapshot>
  }
  remote: {
    session: {
      rename(request: { sessionId: string; title: string }): Promise<{
        readonly ok: boolean
        readonly error?: { readonly code?: string; readonly message?: string }
      } | undefined>
    }
  }
  /** Panel navigation used by the compact sidebar entry. */
  layout: {
    readonly panelInfo: Source<{ readonly activePanelId: string | null }>
    selectPanel(panelId: string | null): void
  }
}

/** Props injected into {@link import('./WorkspaceBrowser.js').WorkspaceBrowser}. */
export interface BrowserServices {
  openWorkspaceMenu?(workspace: WorkspaceRecord, point: MenuPoint): void
  readonly sessionStatus: PluginRuntime['uiSession']['sessionStatus']
  readonly workspaces: Source<WorkspaceCatalogSnapshot>
  readonly sessions: Source<SessionCatalogSnapshot>
  readonly uiWorkspace: WorkspaceActions
  readonly workspaceController: WorkspaceRegistryActions
  /** Rename through the public remote; throws a user-facing error on refusal. */
  renameSession(sessionId: string, title: string): Promise<void>
}

/**
 * Translate the runtime context into the port consumed by the view.
 *
 * Called lazily when the panel mounts, so plugin load never requires the
 * remote transport to be ready.
 */
export function createBrowserServices(runtime: PluginRuntime): BrowserServices {
  const ui = runtime.uiWorkspace
  return {
    workspaces: workspaceCatalog(runtime.workspaces),
    openWorkspaceMenu: runtime.contextMenus && (({ workspaceId, title, path }, point) => runtime.contextMenus?.open({
      kind: 'workspace', value: { workspaceId, path, displayTitle: title },
    }, point)),
    sessions: runtime.sessions.list,
    sessionStatus: runtime.uiSession.sessionStatus,
    // Delegate instead of spreading: the Host service may expose prototype
    // methods, and the directory methods are adapted explicitly.
    uiWorkspace: {
      pickDirectory: createDirectoryPicker(ui),
      openSession: (sessionId) => ui.openSession(sessionId),
      startSession: (workspaceId) => ui.startSession(workspaceId),
      archiveSession: async (sessionId, options) => {
        // Archiving the Host's current main session clears its selection and
        // can close whichever panel is active. Confirm both archive-specific
        // state (the target entered the archived set) and an empty current
        // selection before restoring; an unrelated clearMain or replacement
        // session is not the archive side effect we intend to undo.
        const browserWasActive = runtime.layout.panelInfo.getSnapshot().activePanelId === PANEL_ID
        const initialWorkspaces = runtime.workspaces.list.getSnapshot()
        const targetWasArchived = initialWorkspaces.archivedSessionIds?.includes(sessionId) === true
        let archiveConfirmed = false
        const observeArchiveState = () => {
          if (targetWasArchived) return
          const snapshot = runtime.workspaces.list.getSnapshot()
          if (snapshot.archivedSessionIds?.includes(sessionId)) archiveConfirmed = true
        }
        const initialSessions = runtime.sessions.list.getSnapshot()
        const initialSelection = initialSessions.phase === 'ready'
          ? readSessionSelection(initialSessions.ids ?? [], initialSessions.byId ?? {})
          : { known: false as const }
        const mayClearCurrent = initialSelection.known && initialSelection.currentSessionId === sessionId
        let hostClearedMainSelection = false
        let userNavigation = false
        let anotherPanelWasSelected = false
        const observeSelection = () => {
          if (!mayClearCurrent) return
          const snapshot = runtime.sessions.list.getSnapshot()
          if (snapshot.phase !== 'ready') return
          const selection = readSessionSelection(snapshot.ids ?? [], snapshot.byId ?? {})
          // A different current id means an explicit session replacement, not
          // the Host clearing the archive target. Restore only when no main
          // session remains selected at all.
          if (selection.known && selection.currentSessionId === undefined) hostClearedMainSelection = true
        }
        const restoreBrowserIfCleared = () => {
          if (!browserWasActive) return
          observeArchiveState()
          const activePanelId = runtime.layout.panelInfo.getSnapshot().activePanelId
          if (activePanelId !== null) {
            if (activePanelId !== PANEL_ID) anotherPanelWasSelected = true
            return
          }
          if (userNavigation || anotherPanelWasSelected || !archiveConfirmed || !hostClearedMainSelection) {
            // Without both archive-specific confirmation and an empty main
            // selection, a null transition is user navigation, not recovery.
            if (!archiveConfirmed || !hostClearedMainSelection) userNavigation = true
            return
          }
          try {
            runtime.layout.selectPanel(PANEL_ID)
          } catch (error) {
            // Archiving has already been attempted. A failure to restore the
            // view must not mask the Host's actual mutation result.
            console.warn('dsh-workspace-browser: 无法恢复工作区浏览器。', error)
          }
        }
        const unsubscribePanel = browserWasActive
          ? runtime.layout.panelInfo.subscribe(restoreBrowserIfCleared)
          : () => {}
        const unsubscribeSessions = mayClearCurrent
          ? runtime.sessions.list.subscribe(observeSelection)
          : () => {}
        try {
          await ui.archiveSession(sessionId, options)
        } finally {
          observeSelection()
          // Snapshot callbacks cover Host cleanup during propagation; this
          // final check handles cleanup immediately before promise settlement.
          restoreBrowserIfCleared()
          unsubscribeSessions()
          unsubscribePanel()
        }
      },
      unarchiveSession: (sessionId) => ui.unarchiveSession(sessionId),
      pinSession: (sessionId) => ui.pinSession(sessionId),
      unpinSession: (sessionId) => ui.unpinSession(sessionId),
      forkSession: (sessionId) => ui.forkSession(sessionId),
      createDirectory: ui.createDirectory?.bind(ui),
      listDirectory: async (path, signal) => {
        try {
          return normalizeDirectoryListing(await ui.listDirectory(path, signal))
        } catch (error) {
          // Preserve the structured refusal as `cause`, but give the dialog a
          // message it can show without knowing the remote error taxonomy.
          throw new Error(directoryFailureMessage(error), { cause: error })
        }
      },
    },
    workspaceController: {
      insertBefore: (workspaceId, beforeWorkspaceId) => runtime.workspaces.insertBefore(workspaceId, beforeWorkspaceId),
      create: async (path) => {
        try {
          const created = await runtime.workspaces.create({ path })
          return {
            workspaceId: created.workspaceId,
            title: created.title,
            path: created.path,
            sessionIds: created.sessionIds ?? [],
          }
        } catch (error) {
          throw new Error(workspaceFailureMessage(error), { cause: error })
        }
      },
      rename: async (workspaceId, title) => {
        try {
          await runtime.workspaces.rename(workspaceId, title)
        } catch (error) {
          throw new Error(workspaceFailureMessage(error), { cause: error })
        }
      },
      delete: async (workspaceId) => {
        try {
          await runtime.workspaces.delete(workspaceId)
        } catch (error) {
          throw new Error(workspaceFailureMessage(error), { cause: error })
        }
      },
    },
    renameSession: async (sessionId, title) => {
      // The remote reports business refusals in the result envelope instead of
      // rejecting; normalize both channels to one thrown error.
      const result = await runtime.remote.session.rename({ sessionId, title })
      if (!result?.ok) {
        throw new Error(result?.error?.message ?? result?.error?.code ?? 'DSH 拒绝了重命名请求')
      }
    },
  }
}

/** Join the independently published environment and availability feeds by ID, never by path. */
export function workspaceCatalog({ list, environments, unavailableDirectories }: PluginRuntime['workspaces']): Source<WorkspaceCatalogSnapshot> {
  if (!environments) return list
  let previous: WorkspaceCatalogSnapshot | undefined
  let saved: readonly EnvironmentRow[] | undefined
  let missing: ReadonlySet<string> | undefined
  let result: WorkspaceCatalogSnapshot
  return {
    subscribe(listener) {
      const disposers = [list.subscribe(listener), environments.subscribe(listener), unavailableDirectories?.subscribe(listener)]
      return () => disposers.forEach(dispose => dispose?.())
    },
    getSnapshot() {
      const snapshot = list.getSnapshot()
      const rows = environments.getSnapshot()
      const unavailable = unavailableDirectories?.getSnapshot()
      if (previous === snapshot && saved === rows && missing === unavailable) return result
      previous = snapshot
      saved = rows
      missing = unavailable
      const byId = new Map(rows.map(row => [row.environmentId, row.resources]))
      const items = snapshot.items?.map(workspace => {
        const resources = workspace.defaultEnvironmentId ? byId.get(workspace.defaultEnvironmentId) : undefined
        const paths = resources?.filter(resource => resource.kind === 'dir').map(resource => resource.path) ?? []
        const directories = [workspace.path, ...paths.filter(path => path !== workspace.path)]
        return { ...workspace, directories, unavailable: directories.filter(path => unavailable?.has(path)) }
      })
      result = items ? { ...snapshot, items } : snapshot
      return result
    },
  }
}

/** Subscribe a component to one host snapshot source. */
export function useSource<T>(source: Source<T>): T {
  const subscribe = useCallback((listener: () => void) => source.subscribe(listener), [source])
  const getSnapshot = useCallback(() => source.getSnapshot(), [source])
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

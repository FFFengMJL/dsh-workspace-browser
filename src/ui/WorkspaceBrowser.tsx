/**
 * The workspace browser panel.
 *
 * Responsibilities:
 * - read the two host catalog snapshots (workspace + session metadata),
 * - own transient navigation state (open workspace, query, scroll),
 * - derive every list through the shared filters in `logic.ts`,
 * - translate user intent into DSH public service calls.
 *
 * It never reads conversation bodies, never scans the filesystem, and never
 * writes DSH state except through `uiWorkspace` / the workspace controller.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  filterSessionIds,
  getUngroupedSessionIds,
  groupWorkspacesByParent,
  indexWorkspaceOwners,
  matchesQuery,
  parentLabelFor,
  prioritizePinnedWorkspaces,
  sortWorkspaces,
  splitHiddenWorkspaces,
  workspaceMoveAnchor,
  workspacePathProblem,
  workspaceTitleProblem,
  type SearchScope,
  type SessionOrder,
  type WorkspaceGroupBy,
  type WorkspaceOrder,
  type WorkspaceRecord,
} from '../logic.js'
import { SessionRow, WorkspaceCard, type SessionAction } from './cards.js'
import { AddWorkspaceDialog, ArchiveConfirmDialog, DeleteWorkspaceDialog, HiddenWorkspacesDialog, RenameDialog, WorkspaceRenameDialog } from './dialogs.js'
import { ChevronDownIcon, CopyIcon, HistoryIcon, PlusIcon, SettingsIcon } from './icons.js'
import { consumeAddWorkspaceIntent, onAddWorkspaceRequest, onWorkspaceRequest, onPendingRequest } from './intents.js'
import { QuickSwitch } from './QuickSwitch.js'
import { updateBrowserPreferences, useBrowserPreferences } from './preferences.js'
import { useVisitIds } from './visits.js'
import { badgeFor, statusBuckets, type FocusStatus } from './badges.js'
import { readSessionSelection, useSource, workspaceFailureMessage, chooserFallbackMessage, type BrowserServices, type HostSessionRow } from './runtime.js'
import { styles } from './styles.js'
import { ArchiveSegments, LayoutSegments, toolbarStyles } from './toolbar.js'

/** Session rows rendered before the "load more" control appears. */
const SESSION_PAGE_SIZE = 80

/** Stable empty values so memo dependencies do not churn on every render. */
const EMPTY_WORKSPACES: readonly WorkspaceRecord[] = []
const EMPTY_SESSIONS: Readonly<Record<string, HostSessionRow>> = {}

/** Per-panel view state that is not worth persisting to storage. */
interface ViewState {
  workspaceId: string | null
  query: string
  scope: SearchScope
  overview?: { query: string; scope: SearchScope; scrollY: number; depth: number; anchor?: string; offset?: number }
  anchor?: string
  offset?: number
  depth?: number
  idleOpen?: boolean
  /** Captured before leaving for a conversation, restored on return. */
  scrollY: number
}

/**
 * In-page navigation memory.
 *
 * Opening a conversation unmounts this panel, so the selected workspace and
 * query would otherwise reset on return. Preferences (order, grouping, filters)
 * are persisted separately; this object only holds the current navigation
 * position and never contains conversation content.
 */
const navigationMemory: ViewState = { workspaceId: null, query: '', scope: 'all', scrollY: 0 }

let rememberedStatus: FocusStatus | null = null

// The panel or an enclosing shell viewport may own the scrollbar.
function panelScroller(root: HTMLElement): Element {
  for (let node: HTMLElement | null = root; node; node = node.parentElement) {
    if (node.scrollHeight <= node.clientHeight) continue
    const style = getComputedStyle(node)
    if (/^(auto|scroll|overlay)$/.test(style.overflowY || style.overflow)) return node
  }
  return document.scrollingElement ?? root
}

interface Notice {
  text: string
  undoArchive?: string
  /** Set after a successful fork so the notice can offer to open the child. */
  forkedId?: string
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

export function WorkspaceBrowser({
  workspaces: workspaceSource,
  openWorkspaceMenu,
  sessions: sessionSource,
  sessionStatus,
  uiWorkspace,
  workspaceController,
  renameSession,
}: BrowserServices): React.JSX.Element {
  const workspaceSnapshot = useSource(workspaceSource)
  const sessionSnapshot = useSource(sessionSource)
  const statuses = useSource(sessionStatus)
  const { preferences, update: updatePreferences } = useBrowserPreferences()

  const [view, setView] = useState<ViewState>(() => ({ ...navigationMemory }))
  const [busyId, setBusyId] = useState<string | null>(null)
  const actionLock = useRef(false)
  const [focusStatus, setFocusStatus] = useState<FocusStatus | null>(rememberedStatus)
  React.useLayoutEffect(() => { rememberedStatus = focusStatus }, [focusStatus])
  const [visibleLimit, setVisibleLimit] = useState(view.depth ?? SESSION_PAGE_SIZE)
  const visits = useVisitIds()
  const [notice, setNotice] = useState<Notice | null>(null)
  const [archiveTarget, setArchiveTarget] = useState<string | null>(null)
  const [renameTarget, setRenameTarget] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [hiddenDialogOpen, setHiddenDialogOpen] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [switching, setSwitching] = useState(false)
  const [idleOpen, setIdleOpen] = useState(view.idleOpen ?? false)
  // Workspace registration mutations. Only one of the two dialogs is open at a
  // time, so they share one busy/error pair instead of four state slots.
  const [workspaceRenameTarget, setWorkspaceRenameTarget] = useState<string | null>(null)
  const [workspaceRenameValue, setWorkspaceRenameValue] = useState('')
  const [workspaceDelete, setWorkspaceDelete] = useState<{ workspaceId: string; title: string } | null>(null)
  const [workspaceDialogBusy, setWorkspaceDialogBusy] = useState(false)
  const [workspaceDialogError, setWorkspaceDialogError] = useState<string | null>(null)
  // Adding a workspace owns a long-lived dialog (path field plus browsing), so
  // its busy/error state stays separate from the rename/delete pair.
  const [addWorkspaceOpen, setAddWorkspaceOpen] = useState(false)
  const [addWorkspaceBusy, setAddWorkspaceBusy] = useState(false)
  const [addWorkspaceError, setAddWorkspaceError] = useState<string | null>(null)
  // Bumped only when the chooser refuses, so the dialog opens already listing
  // the Host instead of asking the user for one more click in a browse-only
  // composition. null means a manual opening with no automatic listing.
  const [addWorkspaceBrowseRequest, setAddWorkspaceBrowseRequest] = useState<number | null>(null)
  const addWorkspaceFlowRef = useRef(false)
  const chooseWorkspaceDirectoryRef = useRef<() => void>(() => {})
  const mountedRef = useRef(true)
  const rootRef = useRef<HTMLElement>(null)

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  const workspaces = workspaceSnapshot?.items ?? EMPTY_WORKSPACES
  const sessionsById = sessionSnapshot?.byId ?? EMPTY_SESSIONS
  /** Host list order; falls back to object key order if a source omits ids. */
  const sessionIds = sessionSnapshot?.ids ?? Object.keys(sessionsById)

  const archivedIds = useMemo(
    () => new Set(workspaceSnapshot?.archivedSessionIds ?? []),
    [workspaceSnapshot],
  )
  const pinnedIds = useMemo(
    () => new Set(workspaceSnapshot?.pinnedSessionIds ?? []),
    [workspaceSnapshot],
  )
  const pinnedWorkspaceIds = useMemo(
    () => new Set(preferences.pinnedWorkspaceIds),
    [preferences.pinnedWorkspaceIds],
  )
  const hiddenWorkspaceIds = useMemo(
    () => new Set(preferences.hiddenWorkspaceIds),
    [preferences.hiddenWorkspaceIds],
  )
  const workspaceOwners = useMemo(() => indexWorkspaceOwners(workspaces), [workspaces])

  const visibility = useMemo(() => ({
    sessionsById, archivedIds, pinnedIds,
    archivedFilter: preferences.archivedFilter,
    showSubagents: preferences.showSubagents,
    showBlankSessions: preferences.showBlankSessions,
    selection: readSessionSelection(sessionIds, sessionsById),
  }), [sessionsById, sessionIds, archivedIds, pinnedIds, preferences.archivedFilter,
    preferences.showSubagents, preferences.showBlankSessions])

  // Filter timestamps, not membership: keep the original workspace records.
  const activityRows = useMemo(() => {
    if (preferences.workspaceOrder !== 'recent') return sessionsById
    const ids = filterSessionIds({ ...visibility, ids: Object.keys(sessionsById) })
    return Object.fromEntries(ids.map(id => [id, sessionsById[id]]))
  }, [preferences.workspaceOrder, visibility, sessionsById])

  // Registry order (drives manual reordering) and display order (pin first).
  const registryOrdered = useMemo(() => {
    if (preferences.workspaceOrder !== 'visited') return sortWorkspaces(workspaces, activityRows, preferences.workspaceOrder)
    const ranks = new Map<string, number>()
    visits.forEach((id, rank) => {
      const owner = workspaceOwners.get(id)
      if (owner && sessionsById[id] && !ranks.has(owner.workspaceId)) ranks.set(owner.workspaceId, rank)
    })
    return [...workspaces].sort((a, b) => (ranks.get(a.workspaceId) ?? visits.length) - (ranks.get(b.workspaceId) ?? visits.length))
  }, [workspaces, activityRows, preferences.workspaceOrder, visits, workspaceOwners, sessionsById])
  const orderedWorkspaces = useMemo(
    () => prioritizePinnedWorkspaces(registryOrdered, pinnedWorkspaceIds),
    [registryOrdered, pinnedWorkspaceIds],
  )
  // Registry position decides which move directions are possible; pinning and
  // grouping only change the display, not the manual order.
  const registryIndex = useMemo(
    () => new Map(registryOrdered.map((workspace, index) => [workspace.workspaceId, index])),
    [registryOrdered],
  )
  const visibleWorkspaces = useMemo(
    () => orderedWorkspaces.filter((workspace) => !hiddenWorkspaceIds.has(workspace.workspaceId)),
    [orderedWorkspaces, hiddenWorkspaceIds],
  )
  const hiddenSplit = useMemo(
    () => splitHiddenWorkspaces(orderedWorkspaces, hiddenWorkspaceIds),
    [orderedWorkspaces, hiddenWorkspaceIds],
  )

  const filterOptions = useMemo(() => ({
    ...visibility,
    query: view.query,
    order: preferences.sessionOrder,
  }), [visibility, view.query, preferences.sessionOrder])

  /**
   * Shared row filter. `owners` is only passed where the query should also
   * match the owning workspace (global search), not in a workspace detail view.
   */
  const sessionRows = (ids: readonly string[], owners?: ReadonlyMap<string, WorkspaceRecord>): string[] =>
    filterSessionIds({ ...filterOptions, ids, owners })
  const workspaceRows = (workspace: WorkspaceRecord) =>
    filterSessionIds({ ...filterOptions, query: '', ids: workspace.sessionIds })

  const details = workspaces.find((workspace) => workspace.workspaceId === view.workspaceId)
  const detailRows = details ? sessionRows(details.sessionIds) : []

  const workspaceRenameProblem = workspaceTitleProblem(workspaceRenameValue)

  /**
   * Session rows for the global views. The owner index is passed here (and not
   * in the detail view) so a query can match a workspace name as the search box
   * promises, while a detail search stays scoped to that workspace's sessions.
   */
  const sessionHits = sessionRows(sessionIds, workspaceOwners)
  // Switching must never unarchive a session or expose a hidden project.
  const switchStatus = workspaceSnapshot.state === 'error' ? '工作区加载失败，暂时无法切换会话'
    : workspaceSnapshot.phase !== 'ready' || sessionSnapshot.phase !== 'ready' ? '正在加载工作区和会话…' : ''
  const activeIds = useMemo(() => !switchStatus ? filterSessionIds({
    ...visibility, ids: sessionIds, archivedFilter: 'active',
  }).filter(id => {
    const owner = workspaceOwners.get(id)
    return !owner || !hiddenWorkspaceIds.has(owner.workspaceId)
  }) : [], [switchStatus, visibility, sessionIds, workspaceOwners, hiddenWorkspaceIds])
  const switchRows = useMemo(() => switching ? activeIds.map(id => sessionsById[id]) : [], [activeIds, switching, sessionsById])
  const buckets = useMemo(() => statusBuckets(sessionSnapshot, statuses, activeIds), [sessionSnapshot, statuses, activeIds])
  const labels = { pending: '待处理', running: '运行中', completed: '刚完成' } as const
  const focused = focusStatus ? filterSessionIds({ ...filterOptions, ids: buckets[focusStatus],
    owners: workspaceOwners, archivedFilter: 'active' }) : []
  const ungroupedRows = sessionRows(getUngroupedSessionIds(workspaces, sessionIds))
  const isSearching = Boolean(view.query.trim())
  /** Held in a local const so the notice handler narrows to a plain string. */
  const forkedId = notice?.forkedId
  const workspaceMatches = (workspace: WorkspaceRecord): boolean => matchesQuery(view.query, workspace.title, workspace.directories?.join('\n') ?? workspace.path)
  const workspaceHits = visibleWorkspaces.filter((workspace) => view.scope === 'sessions' || !view.query || workspaceMatches(workspace))

  /** Persist view state so an unmount/remount keeps the user's place. */
  const commitView = (patch: Partial<ViewState>) => {
    if (patch.workspaceId !== undefined || patch.scope !== undefined) setFocusStatus(null)
    const next = { ...view, ...patch, idleOpen }
    if (patch.workspaceId !== undefined && patch.workspaceId !== view.workspaceId) {
      if (patch.workspaceId === null) {
        Object.assign(next, view.overview ?? { query: '', scrollY: 0, depth: SESSION_PAGE_SIZE }, { overview: undefined })
      } else {
        const card = Array.from(rootRef.current?.querySelectorAll<HTMLElement>('[data-wb-project]') ?? [])
          .find(node => node.dataset.wbProject === patch.workspaceId)
        next.overview = view.overview ?? {
          anchor: patch.workspaceId, offset: card?.getBoundingClientRect().top,
          query: view.query, scope: view.scope, depth: visibleLimit,
          scrollY: rootRef.current ? panelScroller(rootRef.current).scrollTop : 0,
        }
        next.query = ''
        next.depth = SESSION_PAGE_SIZE
        next.anchor = undefined
        next.scrollY = 0
      }
      setVisibleLimit(next.depth ?? SESSION_PAGE_SIZE)
    } else if (next.query !== view.query || next.scope !== view.scope) {
      next.depth = SESSION_PAGE_SIZE
      setVisibleLimit(SESSION_PAGE_SIZE)
    }
    Object.assign(navigationMemory, next)
    setView(next)
  }

  // A changed filter set makes the previous "load more" depth meaningless.
  const firstPage = useRef(true)
  useEffect(() => {
    if (firstPage.current) { firstPage.current = false; return }
    setVisibleLimit(SESSION_PAGE_SIZE)
  }, [
    preferences.sessionOrder,
    preferences.archivedFilter,
    preferences.groupBy,
    preferences.showSubagents,
    preferences.showBlankSessions,
  ])

  // Wait for the catalog on remount; never jump on live metadata changes.
  const loading = workspaceSnapshot?.phase === 'pending' || sessionSnapshot?.phase === 'pending'
  React.useLayoutEffect(() => {
    if (loading || !rootRef.current) return
    const scroller = panelScroller(rootRef.current)
    scroller.scrollTop = navigationMemory.scrollY
    const { anchor, offset } = navigationMemory
    if (anchor !== undefined && offset !== undefined) {
      const card = Array.from(rootRef.current.querySelectorAll<HTMLElement>('[data-wb-project]'))
        .find(node => node.dataset.wbProject === anchor)
      if (card) scroller.scrollTop += card.getBoundingClientRect().top - offset
    }
  }, [view.workspaceId, loading])

  // The compact sidebar entry is a separate registration, so it asks through
  // the intent module. A request that arrives before this panel mounts is
  // held there and consumed on mount; later ones arrive as an event.
  const focusRequested = useRef(false)
  React.useLayoutEffect(() => {
    if (!focusRequested.current || loading) return
    focusRequested.current = false
    rootRef.current?.querySelector<HTMLElement>(focusStatus ? '.wb-summary [aria-pressed=true]' : 'h1')?.focus()
  }, [view, loading, focusStatus])
  useEffect(() => onWorkspaceRequest(workspaceId => {
    focusRequested.current = true
    commitView({ workspaceId, query: '', scrollY: 0 })
  }), [view, visibleLimit, idleOpen])
  useEffect(() => onPendingRequest(() => {
    focusRequested.current = true
    const next: ViewState = { workspaceId: null, scope: 'all', query: '', scrollY: 0, overview: undefined, depth: SESSION_PAGE_SIZE, anchor: undefined }
    Object.assign(navigationMemory, next)
    setView(next)
    setFocusStatus('pending')
    if (rootRef.current) panelScroller(rootRef.current).scrollTop = 0
  }), [])
  useEffect(() => {
    const open = () => chooseWorkspaceDirectoryRef.current()
    if (consumeAddWorkspaceIntent()) open()
    return onAddWorkspaceRequest(open)
  }, [])

  const rememberScroll = () => {
    navigationMemory.depth = visibleLimit
    navigationMemory.idleOpen = idleOpen
    navigationMemory.anchor = undefined
    if (rootRef.current) navigationMemory.scrollY = panelScroller(rootRef.current).scrollTop
  }

  const openSession = async (id: string) => {
    if (actionLock.current) return
    actionLock.current = true
    try {
      // Opening an archived session requires unarchiving first; the host then
      // restores it to its recorded workspace position.
      if (archivedIds.has(id)) {
        setBusyId(id)
        await uiWorkspace.unarchiveSession(id)
      }
      if (!mountedRef.current) return
      rememberScroll()
      uiWorkspace.openSession(id)
    } catch (error) {
      setNotice({ text: `无法打开会话：${describeError(error)}` })
    } finally {
      actionLock.current = false
      setBusyId(null)
    }
  }

  const startSession = (workspaceId?: string) => {
    rememberScroll()
    uiWorkspace.startSession(workspaceId)
  }

  const runSessionAction = async (id: string, action: SessionAction | 'undo') => {
    if (actionLock.current) return
    actionLock.current = true
    setBusyId(id)
    setNotice(null)
    try {
      if (action === 'undo') {
        await uiWorkspace.unarchiveSession(id)
        setNotice({ text: '已撤销归档。' })
      } else if (action === 'pin') {
        if (pinnedIds.has(id)) await uiWorkspace.unpinSession(id)
        else await uiWorkspace.pinSession(id)
        setNotice({ text: pinnedIds.has(id) ? '已取消置顶。' : '已置顶会话。' })
      } else if (action === 'archive') {
        if (archivedIds.has(id)) {
          await uiWorkspace.unarchiveSession(id)
          setNotice({ text: '已取消归档。' })
        }
        // A running session needs an explicit stop confirmation; never stop
        // work as a side effect of a single archive click.
        else if (sessionsById[id]?.running || statuses.get(id as Parameters<typeof statuses.get>[0])?.running) setArchiveTarget(id)
        else {
          await uiWorkspace.archiveSession(id)
          setNotice({ text: '会话已归档。', undoArchive: id })
        }
      } else if (action === 'fork') {
        const childId = await uiWorkspace.forkSession(id)
        setNotice({ text: `已创建分叉会话：${childId}`, forkedId: childId })
      } else {
        await navigator.clipboard.writeText(id)
        setNotice({ text: `已复制会话 ID：${id}` })
      }
    } catch (error) {
      setNotice({ text: `操作失败：${describeError(error)}` })
    } finally {
      actionLock.current = false
      setBusyId(null)
    }
  }

  const beginRename = (id: string) => {
    setRenameTarget(id)
    setRenameValue(sessionsById[id]?.title ?? '')
  }

  const confirmRename = async () => {
    const id = renameTarget
    const title = renameValue.trim()
    if (!id || !title || actionLock.current) return
    actionLock.current = true
    setBusyId(id)
    try {
      await renameSession(id, title)
      setRenameTarget(null)
      setNotice({ text: '会话标题已更新。' })
    } catch (error) {
      setNotice({ text: `重命名失败：${describeError(error)}` })
    } finally {
      actionLock.current = false
      setBusyId(null)
    }
  }

  const confirmStopAndArchive = async () => {
    if (!archiveTarget || actionLock.current) return
    actionLock.current = true
    const id = archiveTarget
    setArchiveTarget(null)
    setBusyId(id)
    try {
      await uiWorkspace.archiveSession(id, { stopActivity: true })
      setNotice({ text: '已停止并归档。撤销仅取消归档，不会重启任务。', undoArchive: id })
    } catch (error) {
      setNotice({ text: `归档失败：${describeError(error)}` })
    } finally {
      actionLock.current = false
      setBusyId(null)
    }
  }

  const moveWorkspace = async (workspaceId: string, delta: -1 | 1) => {
    // Manual order is the registry order, so neighbours come from the
    // unpinned list: pinning only reorders the display.
    const move = workspaceMoveAnchor(registryOrdered, workspaceId, delta)
    if (!move) return
    try {
      await workspaceController.insertBefore(move.workspaceId, move.beforeWorkspaceId)
    } catch (error) {
      setNotice({ text: `调整顺序失败：${describeError(error)}` })
    }
  }

  const beginAddWorkspace = () => { void chooseWorkspaceDirectory() }

  /**
   * Close the add dialog and forget the pending fallback token.
   *
   * A later manual opening must not inherit an earlier chooser failure's
   * automatic listing; only a new refusal asks for a new one.
   */
  const closeAddWorkspace = () => {
    setAddWorkspaceOpen(false)
    setAddWorkspaceError(null)
    setAddWorkspaceBrowseRequest(null)
  }

  /**
   * Register an existing Host directory.
   *
   * The local guard only rejects blank and relative input. Everything else
   * (existence, permissions, repeat-path reuse) is decided by the Host, and
   * the returned workspace is authoritative — the panel does not guess whether
   * it was newly created.
   */
  const registerWorkspace = async (path: string) => {
    if (!mountedRef.current) return
    const problem = workspacePathProblem(path)
    if (problem) {
      setAddWorkspaceOpen(true)
      setAddWorkspaceError(problem === 'blank'
        ? '请输入目录路径。'
        : '请输入运行 DSH 的主机上的绝对路径，例如 /srv/project。')
      return
    }
    setAddWorkspaceBusy(true)
    setAddWorkspaceError(null)
    try {
      const created = await workspaceController.create(path.trim())
      if (!mountedRef.current) return
      setAddWorkspaceOpen(false)
      setAddWorkspaceBrowseRequest(null)
      // A workspace hidden earlier must become visible again, otherwise adding
      // it would look like nothing happened. Merge against the latest shared
      // preferences because a native chooser may stay open across tab updates.
      updateBrowserPreferences((latest) => ({
        hiddenWorkspaceIds: latest.hiddenWorkspaceIds.filter((id) => id !== created.workspaceId),
      }))
      commitView({ workspaceId: created.workspaceId, query: '', scrollY: 0 })
      setNotice({ text: `工作区「${created.title}」已就绪。` })
    } catch (error) {
      if (!mountedRef.current) return
      setAddWorkspaceOpen(true)
      setAddWorkspaceError(workspaceFailureMessage(error))
    } finally {
      if (mountedRef.current) setAddWorkspaceBusy(false)
    }
  }

  const confirmAddWorkspace = async (path: string) => {
    if (addWorkspaceFlowRef.current) return
    addWorkspaceFlowRef.current = true
    try {
      await registerWorkspace(path)
    } finally {
      addWorkspaceFlowRef.current = false
    }
  }

  /**
   * Open DSH's chooser; on refusal fall back to browsing the Host in-app.
   *
   * `null` is an intentional cancellation, so it neither registers a workspace
   * nor opens the dialog. A refusal means the composed backend may not serve
   * native picking at all, so the add dialog opens with its first Host listing
   * already requested; manual entry and retry stay available.
   */
  const chooseWorkspaceDirectory = async () => {
    if (addWorkspaceFlowRef.current) return
    addWorkspaceFlowRef.current = true
    setAddWorkspaceBusy(true)
    setAddWorkspaceError(null)
    try {
      const path = await uiWorkspace.pickDirectory()
      if (!mountedRef.current || path === null) return
      await registerWorkspace(path)
    } catch (error) {
      if (!mountedRef.current) return
      setAddWorkspaceOpen(true)
      setAddWorkspaceError(chooserFallbackMessage(describeError(error)))
      // One token per refusal: the dialog consumes it once, and a retry that
      // fails again while the dialog stays open asks for a fresh listing.
      setAddWorkspaceBrowseRequest((current) => (current ?? 0) + 1)
    } finally {
      addWorkspaceFlowRef.current = false
      if (mountedRef.current) setAddWorkspaceBusy(false)
    }
  }
  chooseWorkspaceDirectoryRef.current = () => { void chooseWorkspaceDirectory() }

  const beginWorkspaceRename = (workspace: WorkspaceRecord) => {
    setWorkspaceRenameTarget(workspace.workspaceId)
    setWorkspaceRenameValue(workspace.title)
    setWorkspaceDialogError(null)
  }

  const confirmWorkspaceRename = async () => {
    const target = workspaceRenameTarget
    if (!target || workspaceRenameProblem !== null) return
    setWorkspaceDialogBusy(true)
    setWorkspaceDialogError(null)
    try {
      await workspaceController.rename(target, workspaceRenameValue.trim())
      setWorkspaceRenameTarget(null)
      setNotice({ text: '工作区名称已更新。' })
    } catch (error) {
      setWorkspaceDialogError(workspaceFailureMessage(error))
    } finally {
      setWorkspaceDialogBusy(false)
    }
  }

  const confirmWorkspaceDelete = async () => {
    const target = workspaceDelete
    if (!target) return
    setWorkspaceDialogBusy(true)
    setWorkspaceDialogError(null)
    try {
      await workspaceController.delete(target.workspaceId)
      setWorkspaceDelete(null)
      // The registration is gone, so a pin or hidden entry for it would only
      // be a stale id from here on. The Host keeps the folder and every log.
      if (preferences.pinnedWorkspaceIds.includes(target.workspaceId) || preferences.hiddenWorkspaceIds.includes(target.workspaceId)) {
        updatePreferences({
          pinnedWorkspaceIds: preferences.pinnedWorkspaceIds.filter((id) => id !== target.workspaceId),
          hiddenWorkspaceIds: preferences.hiddenWorkspaceIds.filter((id) => id !== target.workspaceId),
        })
      }
      if (view.workspaceId === target.workspaceId) commitView({ workspaceId: null, scrollY: 0 })
      setNotice({ text: `已删除工作区「${target.title}」。文件夹与会话记录已保留。` })
    } catch (error) {
      setWorkspaceDialogError(workspaceFailureMessage(error))
    } finally {
      setWorkspaceDialogBusy(false)
    }
  }

  const toggleWorkspacePin = (id: string) => {
    const next = new Set(preferences.pinnedWorkspaceIds)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    updatePreferences({ pinnedWorkspaceIds: [...next] })
  }

  const toggleWorkspaceHidden = (id: string) => {
    const next = new Set(preferences.hiddenWorkspaceIds)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    updatePreferences({ hiddenWorkspaceIds: [...next] })
  }

  /** Remove only the restored ids; every other hidden workspace stays hidden. */
  const restoreHiddenWorkspaces = (ids: readonly string[]) => {
    const removing = new Set(ids)
    updatePreferences({
      hiddenWorkspaceIds: preferences.hiddenWorkspaceIds.filter((id) => !removing.has(id)),
    })
  }

  const heading = (title: string, count: string) => <div className="wb-section-heading">
    <h2>{title}</h2>
    <span>{count}</span>
  </div>

  const renderSessionList = (ids: readonly string[]) => <>
    <div className="wb-session-list">
      {ids.slice(0, visibleLimit).map((id) => {
        const session = sessionsById[id]
        if (!session) return null
        return <SessionRow
          key={id}
          session={session}
          badge={badgeFor(id, sessionSnapshot, statuses)}
          archived={archivedIds.has(id)}
          pinned={pinnedIds.has(id)}
          busy={busyId !== null}
          parentLabel={parentLabelFor(session, sessionsById)}
          onOpen={() => void openSession(id)}
          onAction={(action) => void runSessionAction(id, action)}
          onRename={() => beginRename(id)}
        />
      })}
    </div>
    {ids.length > visibleLimit && <button
      className="wb-more"
      type="button"
      onClick={() => setVisibleLimit((limit) => limit + SESSION_PAGE_SIZE)}
    >
      加载更多（{ids.length - visibleLimit} 项剩余）
    </button>}
  </>

  const renderWorkspaceCard = (workspace: WorkspaceRecord) => {
    const index = registryIndex.get(workspace.workspaceId) ?? -1
    const rows = workspaceRows(workspace)
    const visible = new Set(rows)
    const activity = { pending: 0, running: 0, completed: 0 }
    for (const id of rows) {
      if (archivedIds.has(id)) continue
      const { kind } = badgeFor(id, sessionSnapshot, statuses, visible)
      if (kind === 'question' || kind === 'approval') activity.pending++
      else if (kind === 'running' || kind === 'completed') activity[kind]++
    }
    return <WorkspaceCard
      key={workspace.workspaceId}
      workspace={workspace}
      singleColumn={preferences.compactWorkspaces}
      sessionCount={rows.length}
      activity={activity}
      pinned={pinnedWorkspaceIds.has(workspace.workspaceId)}
      manualOrder={preferences.workspaceOrder === 'manual'}
      canMoveUp={index > 0}
      canMoveDown={index >= 0 && index < registryOrdered.length - 1}
      onOpen={() => commitView({ workspaceId: workspace.workspaceId, scrollY: 0 })}
      onContextMenu={openWorkspaceMenu && (event => {
        event.preventDefault()
        const rect = event.currentTarget.getBoundingClientRect()
        openWorkspaceMenu(workspace, event.clientX || event.clientY
          ? { x: event.clientX, y: event.clientY } : { x: rect.left, y: rect.bottom })
      })}
      onTogglePin={() => toggleWorkspacePin(workspace.workspaceId)}
      onHide={() => toggleWorkspaceHidden(workspace.workspaceId)}
      onMove={(delta) => void moveWorkspace(workspace.workspaceId, delta)}
      onRename={() => beginWorkspaceRename(workspace)}
      onDelete={() => {
        setWorkspaceDelete({ workspaceId: workspace.workspaceId, title: workspace.title })
        setWorkspaceDialogError(null)
      }}
      onStartSession={() => startSession(workspace.workspaceId)}
    />
  }

  const renderWorkspaceList = (list: readonly WorkspaceRecord[]) => preferences.groupBy === 'workspace-tree'
    ? <div className="wb-tree-groups">
      {groupWorkspacesByParent(list).map((group) => <section className="wb-tree-group" key={group.parent}>
        <h3 className="wb-tree-heading">{group.parent}</h3>
        <div className="wb-grid">{group.workspaces.map(renderWorkspaceCard)}</div>
      </section>)}
    </div>
    : <div className="wb-grid">{list.map(renderWorkspaceCard)}</div>

  // Never fold a pinned project, search hit, or an incompletely loaded catalog.
  const idle = new Set(preferences.foldIdleWorkspaces && !details && !isSearching &&
    preferences.archivedFilter === 'active' && sessionSnapshot.phase === 'ready' && workspaceSnapshot.phase === 'ready'
    ? visibleWorkspaces.filter(w => !pinnedWorkspaceIds.has(w.workspaceId) && workspaceRows(w).length === 0)
    : [])

  const content = workspaceSnapshot?.state === 'loading' && workspaces.length === 0
    ? <p className="wb-container wb-empty">正在加载工作区…</p>
    : details
      ? <section className="wb-container wb-section">
        {details.directories && (details.directories.length > 1 || !!details.unavailable?.length) &&
          <details className="wb-directories" open={!!details.unavailable?.length}>
            <summary>工作区目录（{details.directories.length}）{details.unavailable?.length ? ` · ${details.unavailable.length} 个不可用` : null}</summary>
            {details.directories.map((path, i) => <p key={path}>
              {i === 0 ? '主目录' : '附加目录'} · <bdi>{path}</bdi>{details.unavailable?.includes(path) && <strong>（不可用）</strong>}
            </p>)}
          </details>
        }
        {heading('会话', `${detailRows.length} 项`)}
        {renderSessionList(detailRows)}
        {detailRows.length === 0 && <p className="wb-empty">没有符合当前搜索与筛选条件的会话。</p>}
      </section>
      : isSearching && view.scope === 'sessions'
        ? <section className="wb-container wb-section">
          {heading('会话结果', `${sessionHits.length} 项`)}
          {renderSessionList(sessionHits)}
          {sessionHits.length === 0 && <p className="wb-empty">没有匹配的会话。</p>}
        </section>
        : isSearching
          ? <div className="wb-container">
            <section className="wb-section">
              {heading('工作区', `${workspaceHits.length} 项`)}
              {/* `workspaceHits` is already query-filtered in this branch. */}
              <div className="wb-grid">{workspaceHits.map(renderWorkspaceCard)}</div>
            </section>
            {view.scope === 'all' && <section className="wb-section">
              {heading('会话', `${sessionHits.length} 项`)}
              {renderSessionList(sessionHits)}
            </section>}
          </div>
          : preferences.groupBy === 'flat' && view.scope !== 'workspaces'
            ? <section className="wb-container wb-section">
              {heading('全部会话', `${sessionHits.length} 项`)}
              {renderSessionList(sessionHits)}
            </section>
            : view.scope === 'workspaces' || (!isSearching && view.scope !== 'sessions')
              ? <section className="wb-container wb-section">
                {heading('工作区', `${visibleWorkspaces.length} 项`)}
                {renderWorkspaceList(visibleWorkspaces.filter(w => !idle.has(w)))}
                {idle.size > 0 && <details className="wb-idle" open={idleOpen}>
                  <summary onClick={event => {
                    event.preventDefault()
                    setIdleOpen(open => !open)
                  }}>暂无可见未归档会话（{idle.size}）</summary>
                  {renderWorkspaceList([...idle])}
                </details>}
                {preferences.hiddenWorkspaceIds.length > 0 && <button
                  className="wb-secondary"
                  type="button"
                  onClick={() => setHiddenDialogOpen(true)}
                >
                  管理隐藏的工作区（{hiddenSplit.hidden.length}）
                </button>}
                {view.scope !== 'workspaces' && ungroupedRows.length > 0 && <section className="wb-ungrouped">
                  {heading('未分组', `${ungroupedRows.length} 个会话`)}
                  {renderSessionList(ungroupedRows)}
                </section>}
                {visibleWorkspaces.length === 0 && <p className="wb-empty">没有已注册的工作区。可以点击「添加工作区」注册一个现有目录。</p>}
              </section>
              : <section className="wb-container wb-section">
                {heading('全部会话', `${sessionHits.length} 项`)}
                {renderSessionList(sessionHits)}
              </section>

  const activeFilterLabels = [
    !details && !focusStatus && view.scope !== 'all' ? `范围：${view.scope === 'workspaces' ? '工作区' : '会话'}` : '',
    preferences.showSubagents ? '显示子代理' : '',
    preferences.showBlankSessions ? '显示空白会话' : '',
  ].filter(Boolean)
  const filterCount = activeFilterLabels.length

  const resetFilters = () => {
    setFocusStatus(null)
    if (!details) commitView({ scope: 'all' })
    updatePreferences({ archivedFilter: 'active', showSubagents: false, showBlankSessions: false })
  }

  return <main ref={rootRef} className="wb-root" data-compact={preferences.compactWorkspaces}>
    <style>{styles}</style>
    {switching && <QuickSwitch workspaces={visibleWorkspaces} sessions={switchRows} visits={visits}
      status={switchStatus}
      onStartSession={id => {
        setSwitching(false)
        if (visibleWorkspaces.some(w => w.workspaceId === id)) startSession(id)
      }}
      onClose={() => setSwitching(false)}
      onWorkspace={workspaceId => {
        setSwitching(false)
        if (visibleWorkspaces.some(w => w.workspaceId === workspaceId)) commitView({ workspaceId, query: '', scrollY: 0 })
      }}
      onSession={id => {
        setSwitching(false)
        if (switchRows.some(row => row.id === id)) void openSession(id)
      }} />}

    <header className="wb-container wb-header">
      <style>{toolbarStyles}</style>
      <div className="wb-title-row">
        {details && <button className="wb-back" type="button" onClick={() => commitView({ workspaceId: null, scrollY: 0 })}>← 所有工作区</button>}
        <div className="wb-title">
          <h1 tabIndex={-1}>{details?.title ?? '工作区浏览器'}</h1>
          {details && <p className="wb-path">
            <span title={details.path}><bdi>{details.path}</bdi></span>
            <button type="button" title="复制工作区路径" aria-label="复制工作区路径" onClick={async () => {
              try {
                await navigator.clipboard.writeText(details.path)
                setNotice({ text: '已复制工作区路径' })
              } catch {
                setNotice({ text: '复制路径失败，请手动复制工作区路径。' })
              }
            }}>
              <CopyIcon size={15} />
            </button>
            {openWorkspaceMenu && <button type="button" aria-haspopup="menu" title="编辑目录、归档全部会话等 DSH 操作" onClick={event => {
              const rect = event.currentTarget.getBoundingClientRect()
              openWorkspaceMenu(details, { x: rect.left, y: rect.bottom })
            }}>工作区操作 ▾</button>}
          </p>}
        </div>
        <div className="wb-head-actions">
          <button type="button" className="wb-secondary" aria-haspopup="dialog" title="查看最近打开的会话，或搜索工作区与会话"
            onClick={() => setSwitching(true)}><HistoryIcon /> 最近打开</button>
          {details && <button className="wb-primary" type="button" onClick={() => startSession(details.workspaceId)}><PlusIcon />新会话</button>}
          {!details && <button className="wb-primary" type="button" onClick={beginAddWorkspace}><PlusIcon />添加工作区</button>}
        </div>
      </div>

      <div className="wb-toolbar">
        <label className="wb-search">
          <span aria-hidden="true">⌕</span>
          <input
            value={view.query}
            onChange={(event) => commitView({ query: event.target.value })}
            placeholder={details ? '搜索当前工作区的会话…' : '搜索工作区、路径、会话标题或 ID…'}
            aria-label="搜索工作区与会话"
          />
        </label>
        <ArchiveSegments filter={{ ...filterOptions, archivedFilter: focusStatus ? 'active' : preferences.archivedFilter,
          ids: details?.sessionIds ?? sessionIds, owners: details ? undefined : workspaceOwners }}
          onChange={archivedFilter => { setFocusStatus(null); updatePreferences({ archivedFilter }) }} />
        <label className="wb-sort">排序 <select
          value={details || focusStatus ? preferences.sessionOrder : preferences.workspaceOrder}
          onChange={(event) => details || focusStatus
            ? updatePreferences({ sessionOrder: event.target.value as SessionOrder })
            : updatePreferences({ workspaceOrder: event.target.value as WorkspaceOrder })}
        >
          {details || focusStatus
            ? <><option value="manual">手动顺序</option><option value="recent">最近活动</option></>
            : <><option value="manual">手动顺序</option><option value="name">名称</option><option value="recent">最近活动</option><option value="visited">最近访问</option></>}
        </select></label>
        {!details && !focusStatus && view.scope !== 'sessions' && (preferences.groupBy !== 'flat' || view.scope === 'workspaces' || isSearching) &&
          <LayoutSegments list={preferences.compactWorkspaces} onChange={compactWorkspaces => updatePreferences({ compactWorkspaces })} />}
        <button
          className="wb-filter-toggle"
          type="button"
          title="筛选与插件设置"
          aria-expanded={filtersOpen}
          aria-controls="wb-filter-panel"
          onClick={() => setFiltersOpen((open) => !open)}
        >
          <SettingsIcon size={14} />
          <span>筛选与设置</span>
          {!details && preferences.groupBy !== 'workspace' && <span className="wb-filter-state">
            {preferences.groupBy === 'workspace-tree' ? '工作区树' : '平铺'}
          </span>}
          {filterCount > 0 && <span className="wb-filter-count">{filterCount}</span>}
          <span className="wb-filter-chevron" aria-hidden="true"><ChevronDownIcon size={14} /></span>
        </button>
      </div>
      {filterCount > 0 && <p className="wb-active-filters">已启用：{activeFilterLabels.join('、')}</p>}

      <section className="wb-filter-panel" id="wb-filter-panel" aria-label="筛选与设置" hidden={!filtersOpen}>
        <div className="wb-filter-grid">
          {!details && <label>范围 <select value={view.scope} onChange={(event) => commitView({ scope: event.target.value as SearchScope })}>
            <option value="all">全部</option>
            <option value="workspaces">工作区</option>
            <option value="sessions">会话</option>
          </select></label>}
          {!details && <label>分组 <select
            value={preferences.groupBy}
            onChange={(event) => updatePreferences({ groupBy: event.target.value as WorkspaceGroupBy })}
          >
            <option value="workspace">工作区</option>
            <option value="workspace-tree">工作区树</option>
            <option value="flat">平铺</option>
          </select></label>}
          <label className="wb-toggle">
            <input
              type="checkbox"
              checked={preferences.showSubagents}
              onChange={(event) => updatePreferences({ showSubagents: event.target.checked })}
            />显示子代理会话
          </label>
          <label className="wb-toggle" title="列出所有尚未开始对话的会话，包括未发送的草稿；默认只显示当前打开的那一个">
            <input
              type="checkbox"
              checked={preferences.showBlankSessions}
              onChange={(event) => updatePreferences({ showBlankSessions: event.target.checked })}
            />显示空白会话
          </label>
          {filterCount > 0 && <button className="wb-reset-filters" type="button" onClick={resetFilters}>重置筛选</button>}
        </div>
        <div className="wb-settings-section">
          <h3>插件设置</h3>
          <label className="wb-toggle">
            <input type="checkbox" checked={preferences.foldIdleWorkspaces}
              onChange={event => updatePreferences({ foldIdleWorkspaces: event.target.checked })} />收起暂无可见未归档会话的工作区
          </label>
          <label className="wb-toggle" title="用紧凑入口替换 DSH 原生会话树；关闭后立即恢复原生树">
            <input
              type="checkbox"
              checked={preferences.simplifySidebar}
              onChange={(event) => updatePreferences({ simplifySidebar: event.target.checked })}
            />简化原生会话树
          </label>
          <label>侧栏快捷入口
            <select value={preferences.shortcutLimit} onChange={event => {
              const n = Number(event.target.value)
              updatePreferences({ shortcutLimit: n === 10 || n === 15 || n === 20 ? n : 0 })
            }}>
              <option value={0}>手动管理（不限）</option>
              {[10, 15, 20].map(n => <option key={n} value={n}>最近 {n} 个</option>)}
            </select>
          </label>
          <p className="wb-boundary">限制仅影响简化侧栏显示，额外保留当前、置顶、运行中和待处理的快捷入口。</p>
          <label className="wb-toggle" title="在原生新会话/空白会话的工作区选择器中加入关键词、全路径、全拼和首字母搜索；关闭后立即恢复原生菜单">
            <input
              type="checkbox"
              checked={preferences.enhanceWorkspacePicker}
              onChange={(event) => updatePreferences({ enhanceWorkspacePicker: event.target.checked })}
            />增强原生工作区选择器
          </label>
          <p className="wb-boundary">浏览偏好保存在本插件独立的浏览器存储，并可在同源标签页间同步；不与原生侧栏同步。这里只搜索会话元数据，不读取对话正文。</p>
        </div>
      </section>
    </header>

    {!details && !switchStatus && <div className="wb-container wb-summary" role="group" aria-label="未归档会话状态">
      <span>{visibleWorkspaces.length} 个工作区 · {activeIds.length} 个未归档会话</span>
      {(['pending', 'running', 'completed'] as const).map(key => <button type="button" key={key}
        className="wb-secondary" data-status={key} aria-pressed={focusStatus === key}
        onClick={() => { setFocusStatus(focusStatus === key ? null : key); setVisibleLimit(SESSION_PAGE_SIZE) }}>
        {labels[key]} {buckets[key].length}
      </button>)}
    </div>}
    {notice && <div className="wb-container wb-notice" role="status">
      <span>{notice.text}</span>
      <span>
        {notice.undoArchive && <button className="wb-undo" type="button" disabled={busyId !== null} onClick={() => { if (notice.undoArchive) void runSessionAction(notice.undoArchive, 'undo') }}>撤销归档</button>}
        {forkedId && <button type="button" onClick={() => { void openSession(forkedId); setNotice(null) }}>打开分叉</button>}
        <button className="wb-notice-close" type="button" onClick={() => setNotice(null)} aria-label="关闭提示">×</button>
      </span>
    </div>}

    {!details && focusStatus ? <section className="wb-container wb-section">
      {heading(`未归档 · ${labels[focusStatus]}`, `${focused.length} 项`)}
      <button type="button" className="wb-secondary" onClick={() => setFocusStatus(null)}>退出状态筛选</button>
      {renderSessionList(focused)}
      {!focused.length && <p className="wb-empty">{switchStatus || '暂无符合条件的会话。'}</p>}
    </section> : content}

    {archiveTarget && <ArchiveConfirmDialog
      busy={busyId === archiveTarget}
      onConfirm={() => void confirmStopAndArchive()}
      onClose={() => setArchiveTarget(null)}
    />}
    {renameTarget && <RenameDialog
      value={renameValue}
      busy={busyId === renameTarget}
      onChange={setRenameValue}
      onConfirm={() => void confirmRename()}
      onClose={() => setRenameTarget(null)}
    />}
    {hiddenDialogOpen && <HiddenWorkspacesDialog
      hidden={hiddenSplit.hidden}
      missingCount={hiddenSplit.missingCount}
      onRestore={restoreHiddenWorkspaces}
      onRestoreAll={() => restoreHiddenWorkspaces(hiddenSplit.hidden.map((workspace) => workspace.workspaceId))}
      onClose={() => setHiddenDialogOpen(false)}
    />}
    {workspaceRenameTarget && <WorkspaceRenameDialog
      value={workspaceRenameValue}
      busy={workspaceDialogBusy}
      invalid={workspaceRenameProblem !== null}
      error={workspaceDialogError}
      onChange={(value) => { setWorkspaceRenameValue(value); setWorkspaceDialogError(null) }}
      onConfirm={() => void confirmWorkspaceRename()}
      onClose={() => { setWorkspaceRenameTarget(null); setWorkspaceDialogError(null) }}
    />}
    {workspaceDelete && <DeleteWorkspaceDialog
      workspaceTitle={workspaceDelete.title}
      busy={workspaceDialogBusy}
      error={workspaceDialogError}
      onConfirm={() => void confirmWorkspaceDelete()}
      onClose={() => { setWorkspaceDelete(null); setWorkspaceDialogError(null) }}
    />}
    {addWorkspaceOpen && <AddWorkspaceDialog
      busy={addWorkspaceBusy}
      error={addWorkspaceError}
      browseRequest={addWorkspaceBrowseRequest}
      onPickDirectory={() => void chooseWorkspaceDirectory()}
      onCreateDirectory={uiWorkspace.createDirectory}
      onListDirectory={(target, signal) => uiWorkspace.listDirectory(target, signal)}
      onSubmit={(path) => void confirmAddWorkspace(path)}
      onClose={closeAddWorkspace}
    />}

    <footer className="wb-container wb-footer">数据来自 DSH 工作区与会话目录快照；打开会话时才切换到原生对话页。</footer>
  </main>
}

/**
 * Optional compact replacement for the native workspace/session tree.
 *
 * The native browser is a `sidebar.workspaces` single-slot occupant. A lower
 * `priority` shadows it while our registration lives; disposing that
 * registration makes the native entry the winner again. The preference that
 * decides this is read at plugin load and on every change, so the feature
 * works whether or not the panel is mounted and can be undone at any time.
 *
 * This is a navigation-only entry on purpose: it opens the full panel instead
 * of re-implementing search, drag ordering, or the native directory flow in a
 * 280px column. The one exception is "添加工作区", which opens the panel and
 * asks it for its add dialog — otherwise that action would be unreachable
 * while the native tree is shadowed.
 */
import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import {
  filterSessionIds,
  groupOpenedSessions,
  isCurrentSidebarSession,
  loadBrowserPreferences,
  sectionAvailableHeight,
  sessionRowTitle,
  type BrowserPreferences,
} from '../logic.js'
import { PANEL_ID } from '../panel.js'
import { ArrowDownIcon, ArrowUpIcon, ChevronDownIcon, CloseIcon, HistoryIcon, PanelIcon, PlusIcon, TrashIcon } from './icons.js'
import { CardMenu } from './cards.js'
import { groupKey, useCollapsedGroups } from './sidebarGroups.js'
import { badgeFor, statusBuckets } from './badges.js'
import { sidebarGroupStyles } from './sidebarGroupStyles.js'
import { requestAddWorkspace, requestPending, requestWorkspace } from './intents.js'
import { QuickSwitch } from './QuickSwitch.js'
import { retainedShortcuts } from './retention.js'
import { useVisitIds } from './visits.js'
import {
  useBrowserPreferences,
  browserPreferenceStorage,
  subscribeBrowserPreferences,
  updateBrowserPreferences,
} from './preferences.js'
import {
  readSessionSelection,
  useSource,
  workspaceCatalog,
  type ContextMenuTriggerProps,
  type PluginRuntime,
  type SessionCatalogSnapshot,
  type SessionMenuTarget,
  type Source,
  type UseContextMenu,
  type WorkspaceCatalogSnapshot,
} from './runtime.js'
import { sidebarStyles, styles } from './styles.js'
import { createOpenedSessionController, type OpenedSessionStore } from './openedSessions.js'

/** Lowest live priority wins; the native occupant registers at the default 0. */
const SHADOW_PRIORITY = -100

/**
 * Host viewport capability for the workspace section (DSH 0.2.2-rc.2+).
 *
 * The shell owns a scrollable viewport above the section and hands the
 * occupant a ref callback for its own vertical scroller. Binding it lets a
 * wheel gesture over the session list move the navigation away first and
 * continue into the list, exactly as the native browser behaves. Older hosts
 * do not supply the hook, which only means the shell keeps native scrolling.
 */
export interface SectionScroller {
  readonly bindScrollerRef: (element: HTMLElement | null) => void
}

/** Owner props the sidebar passes to whoever occupies `sidebar.workspaces`. */
export interface SidebarEntryOwnerProps {
  /** False while the sidebar is collapsed to its 56px rail. */
  readonly wide: boolean
  /** Ask the shell to expand; the browser rides the wide flip. */
  readonly expandSidebar: () => void
  /**
   * The host's shared menu bindings, delivered as a slot standard prop since
   * DSH 0.2.2. Optional so the compact tree still renders on older hosts.
   */
  readonly useContextMenu?: UseContextMenu
  /**
   * Slot hook supplied by the shell's `sidebar.workspaces` inject face since
   * DSH 0.2.2-rc.2. Optional for the same reason as `useContextMenu`.
   */
  readonly useSectionScroller?: () => SectionScroller
}

type SessionBadge = ReturnType<typeof badgeFor>

/** Shared no-op capability so the hook can be called unconditionally. */
const EMPTY_SECTION_SCROLLER: SectionScroller = { bindScrollerRef: () => {} }

/**
 * Hook used when the host predates the section-scroller face.
 *
 * Returning one shared object keeps the binding effect's dependency stable, so
 * an older host re-renders exactly as before instead of rebinding every time.
 */
const useNoSectionScroller = (): SectionScroller => EMPTY_SECTION_SCROLLER

interface SessionOpenButtonProps {
  readonly label: string
  /** Visible row title. */
  readonly name: string
  readonly current: boolean
  readonly badge: SessionBadge
  /** Undefined for provisional rows, mirroring the native tree's blank-row rule. */
  readonly menuTarget?: SessionMenuTarget
  /** Absent on DSH releases before the shared context menu. */
  readonly useContextMenu?: UseContextMenu
  readonly onOpen: () => void
}

interface MenuSessionOpenButtonProps extends Omit<SessionOpenButtonProps, 'menuTarget' | 'useContextMenu'> {
  readonly menuTarget: SessionMenuTarget
  readonly useContextMenu: UseContextMenu
}

/**
 * Row activation button.
 *
 * Hooks cannot be called conditionally, so the menu-bearing variant is a
 * separate component: a host without the standard prop renders the plain
 * button and keeps the browser context menu.
 */
function SessionOpenButton({ menuTarget, useContextMenu, ...view }: SessionOpenButtonProps): React.JSX.Element {
  if (menuTarget === undefined || useContextMenu === undefined) {
    return <SessionOpenButtonView {...view} />
  }
  return <MenuSessionOpenButton {...view} menuTarget={menuTarget} useContextMenu={useContextMenu} />
}

function MenuSessionOpenButton({ menuTarget, useContextMenu, ...view }: MenuSessionOpenButtonProps): React.JSX.Element {
  const trigger = useContextMenu().getTriggerProps(menuTarget)
  return <SessionOpenButtonView {...view} trigger={trigger} />
}

function SessionOpenButtonView({
  label,
  name,
  current,
  badge,
  onOpen,
  trigger,
}: Omit<SessionOpenButtonProps, 'menuTarget' | 'useContextMenu'> & {
  readonly trigger?: ContextMenuTriggerProps
}): React.JSX.Element {
  return <button
    type="button"
    {...trigger}
    className="wb-sidebar-session-open"
    title={name}
    aria-current={current ? 'page' : undefined}
    aria-label={label}
    onClick={onOpen}
  >
    <span className={`wb-sidebar-session-status is-${badge.kind}`} aria-hidden="true" title={badge.label}>{badge.glyph}</span>
    <span className="wb-sidebar-session-title">{name}</span>
  </button>
}

export interface CompactSidebarEntryProps extends SidebarEntryOwnerProps {
  readonly layout: PluginRuntime['layout']
  readonly sessionStatus: PluginRuntime['uiSession']['sessionStatus']
  readonly workspaces: Source<WorkspaceCatalogSnapshot>
  readonly sessions: Source<SessionCatalogSnapshot>
  /** Open a session in the native conversation view. */
  readonly openSession: (sessionId: string) => void
  /** Open (or reuse) a blank session in one workspace. */
  readonly startSession: (workspaceId: string) => void
  readonly openedSessions: OpenedSessionStore
}

/**
 * Simplified wide entry: a launcher, a persistent list of sessions the user
 * actually entered, and a path to the plugin panel where the compact mode can
 * be turned off. The rail variant stays a single icon.
 */
export function CompactSidebarEntry({
  wide,
  expandSidebar,
  layout,
  sessionStatus,
  workspaces,
  sessions,
  openSession,
  startSession,
  openedSessions,
  useContextMenu,
  useSectionScroller = useNoSectionScroller,
}: CompactSidebarEntryProps): React.JSX.Element {
  const workspaceSnapshot = useSource(workspaces)
  const sessionSnapshot = useSource(sessions)
  const statusSnapshot = useSource(sessionStatus)
  const panelInfo = useSource(layout.panelInfo)
  const globalPanelActive = panelInfo.activePanelId !== null
  const openedIds = useSyncExternalStore(openedSessions.subscribe, openedSessions.getSnapshot, openedSessions.getSnapshot)
  const items = workspaceSnapshot.items ?? []
  const sessionIds = sessionSnapshot.ids ?? []
  const sessionsById = sessionSnapshot.byId ?? {}
  const archived = useMemo(() => new Set(workspaceSnapshot.archivedSessionIds ?? []), [workspaceSnapshot.archivedSessionIds])
  const { preferences } = useBrowserPreferences()
  const { shortcutLimit } = preferences
  const [switching, setSwitching] = useState(false)
  const overlay = useRef<HTMLDivElement>(null)
  React.useLayoutEffect(() => {
    if (!wide) setSwitching(false)
    const node = overlay.current
    if (switching && node?.showPopover && !node.matches(':popover-open')) node.showPopover()
  }, [switching, wide])
  const visits = useVisitIds()
  const selection = readSessionSelection(sessionIds, sessionsById)
  const currentSessionId = selection.known ? selection.currentSessionId : undefined
  const switchStatus = workspaceSnapshot.state === 'error' ? '工作区加载失败，暂时无法切换会话'
    : workspaceSnapshot.phase !== 'ready' || sessionSnapshot.phase !== 'ready' ? '正在加载工作区和会话…' : ''
  const targets = useMemo(() => {
    if (!wide || switchStatus) return { projects: [], ids: [], rows: [] }
    const hidden = new Set(preferences.hiddenWorkspaceIds)
    const projects = items.filter(w => !hidden.has(w.workspaceId))
    const excluded = new Set(items.filter(w => hidden.has(w.workspaceId)).flatMap(w => w.sessionIds))
    const ids = filterSessionIds({ ids: sessionIds, sessionsById, archivedIds: archived,
      pinnedIds: new Set(workspaceSnapshot.pinnedSessionIds), selection: readSessionSelection(sessionIds, sessionsById),
      showBlankSessions: preferences.showBlankSessions, showSubagents: preferences.showSubagents,
    }).filter(id => !excluded.has(id))
    return { projects, ids, rows: ids.map(id => sessionsById[id]) }
  }, [wide, switchStatus, preferences, items, sessionIds, sessionsById, archived, workspaceSnapshot.pinnedSessionIds])
  const pendingCount = useMemo(() => statusBuckets(sessionSnapshot, statusSnapshot, targets.ids).pending.length,
    [sessionSnapshot, statusSnapshot, targets.ids])
  const active = useMemo(() => openedIds.filter((id) => (
    !archived.has(id) && sessionsById[id] && sessionsById[id].origin !== 'subagent'
  )), [openedIds, archived, sessionsById])
  const ready = selection.known && sessionSnapshot.phase === 'ready' && workspaceSnapshot.phase === 'ready'
  const visibleIds = useMemo(() => {
    const pinned = new Set(workspaceSnapshot.pinnedSessionIds)
    return retainedShortcuts(active, visits, ready ? shortcutLimit : 0, id => {
      if (id === currentSessionId || pinned.has(id)) return true
      const { kind } = badgeFor(id, sessionSnapshot, statusSnapshot)
      return kind === 'running' || kind === 'approval' || kind === 'question'
    })
  }, [active, visits, ready, shortcutLimit, currentSessionId, workspaceSnapshot.pinnedSessionIds, sessionSnapshot, statusSnapshot])
  const groups = useMemo(() => groupOpenedSessions(visibleIds, items), [visibleIds, items])
  const { collapsed, fold } = useCollapsedGroups()
  const others = ready && currentSessionId !== undefined ? active.filter(id => id !== currentSessionId) : []
  const past = ready ? openedIds.filter(id => archived.has(id) && sessionsById[id]) : []
  const clear = (ids: readonly string[], label: string) => {
    if (ids.length && window.confirm(`${label}（${ids.length} 项）？仅移除本地快捷入口，不关闭或删除会话。`)) {
      openedSessions.removeMany(ids)
    }
  }
  const sessionsRef = useRef<HTMLDivElement>(null)
  const entryRef = useRef<HTMLElement>(null)
  const [sessionsScroll, setSessionsScroll] = useState({ scrollable: false, atEnd: true })
  const sectionScroller = useSectionScroller()

  // Hand the shell the element that actually scrolls this section, so its
  // wheel hand-off can move the navigation away and continue into the list.
  // The rail renders no list; the cleanup releases the binding on collapse and
  // unmount so the shell never forwards a gesture to a detached element.
  useEffect(() => {
    if (!wide) return
    const element = sessionsRef.current
    if (!element) return
    sectionScroller.bindScrollerRef(element)
    return () => sectionScroller.bindScrollerRef(null)
  }, [sectionScroller, wide])

  // The sidebar viewport is shared with the navigation above and the footer
  // below, so the section may only claim the height that is actually left.
  // Measuring it (and re-measuring when the viewport or the navigation
  // changes) lets a long opened-session list fill that space instead of
  // stopping at a fixed cap and leaving a gap above the account entry. A host
  // whose DOM exposes no shared viewport keeps the stylesheet fallback.
  useEffect(() => {
    if (!wide) return
    const entry = entryRef.current
    if (!entry) return
    // The section is rendered inside the shell's workspace cell; the shared
    // viewport is the ancestor that also holds the navigation. The Host marks
    // it in DSH 0.2.2-rc.2; the structural fallback keeps older wrappers
    // working, and a wrong guess is rejected by the offset checks below.
    const cell = entry.parentElement?.parentElement
    const area = (entry.closest('[data-sidebar-scrollport]') as HTMLElement | null) ?? cell?.parentElement ?? null
    if (!area) return
    const measure = () => {
      const areaHeight = area.clientHeight
      // Unlaid-out or hidden trees report zero and must not be trusted.
      if (areaHeight <= 0 || entry.offsetHeight <= 0) return
      // Layout offsets ignore the shell's rail-in transform, the area's scroll
      // position and any page zoom, so they stay comparable with
      // `clientHeight`. A host whose wrappers do not share an offset parent
      // keeps the stylesheet fallback instead of guessing from rects.
      if (entry.offsetParent === null || entry.offsetParent !== area.offsetParent) return
      const entryTop = entry.offsetTop - area.offsetTop
      // The navigation always occupies some space above the section; a zero
      // remainder means the ancestor guess landed on the section's own cell.
      if (!Number.isFinite(entryTop) || entryTop <= 0 || entryTop >= areaHeight) return
      entry.style.setProperty('--wb-sidebar-available', `${sectionAvailableHeight(areaHeight, entryTop)}px`)
    }
    measure()
    // The first frame after mount still runs the shell's entry animation, and
    // the navigation above the section can arrive after this effect, so watch
    // both instead of trusting the first measurement.
    const frame = typeof requestAnimationFrame === 'function' ? requestAnimationFrame(measure) : undefined
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : undefined
    if (observer) {
      observer.observe(area)
      const navigation = area.firstElementChild
      if (navigation instanceof HTMLElement && !navigation.contains(entry)) observer.observe(navigation)
    }
    const mutations = typeof MutationObserver === 'function'
      ? new MutationObserver(measure)
      : undefined
    mutations?.observe(area, { childList: true })
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame)
      mutations?.disconnect()
      observer?.disconnect()
      entry.style.removeProperty('--wb-sidebar-available')
    }
  }, [wide])

  // Show a fade at the cut edge only while there is more content below. The
  // ResizeObserver covers the entry shrinking; the groups dependency covers
  // rows being added or removed without a size change.
  useEffect(() => {
    if (!wide) return
    const element = sessionsRef.current
    if (!element) return
    const update = () => {
      const scrollable = element.scrollHeight > element.clientHeight + 1
      const atEnd = !scrollable || element.scrollTop + element.clientHeight >= element.scrollHeight - 1
      setSessionsScroll((current) => (
        current.scrollable === scrollable && current.atEnd === atEnd
          ? current
          : { scrollable, atEnd }
      ))
    }
    update()
    element.addEventListener('scroll', update, { passive: true })
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(update) : undefined
    observer?.observe(element)
    return () => {
      element.removeEventListener('scroll', update)
      observer?.disconnect()
    }
  }, [groups, wide, collapsed])

  // Wait for the shortcut and its group before consuming a selection change.
  // A status refresh or a manual collapse must not move the user's viewport.
  const located = useRef<string | undefined>(undefined)
  useEffect(() => {
    if (!selection.known) return
    if (!wide || globalPanelActive || currentSessionId === undefined) {
      located.current = undefined
      return
    }
    if (located.current === currentSessionId || workspaceSnapshot.phase === 'pending') return
    const group = groups.find(({ ids }) => ids.includes(currentSessionId))
    if (!group) return
    const key = groupKey(group.workspaceId)
    if (collapsed.has(key)) {
      fold(key, false)
      return
    }
    const list = sessionsRef.current
    const row = list?.querySelector<HTMLElement>('.wb-sidebar-session.is-current')
    if (!list || !row) return
    located.current = currentSessionId
    const bounds = list.getBoundingClientRect()
    const rect = row.getBoundingClientRect()
    if (rect.top < bounds.top) list.scrollTop += rect.top - bounds.top
    else if (rect.bottom > bounds.bottom) list.scrollTop += rect.bottom - bounds.bottom
  }, [selection.known, wide, globalPanelActive, currentSessionId, workspaceSnapshot.phase, groups, collapsed, fold])

  const openBrowser = () => {
    if (!wide) expandSidebar?.()
    try {
      layout.selectPanel(PANEL_ID)
      return true
    } catch (error) {
      // The panel may be temporarily unregistered (for example during a
      // plugin reload); the compact mode can still be turned off from the
      // panel once it is available.
      console.warn('dsh-workspace-browser: 无法打开工作区浏览器。', error)
      return false
    }
  }

  const showWorkspace = (id: string) => {
    if (items.some(w => w.workspaceId === id) && (panelInfo.activePanelId === PANEL_ID || openBrowser())) requestWorkspace(id)
  }

  const addWorkspace = () => {
    openBrowser()
    requestAddWorkspace()
  }

  const openSessionById = (id: string) => {
    try {
      openSession(id)
    } catch (error) {
      console.warn('dsh-workspace-browser: 无法打开会话。', error)
    }
  }

  const startSessionIn = (workspaceId: string) => {
    // The group is derived from the current catalog, but the catalog can
    // change between render and click. Do not send a stale id to the Host.
    if (!items.some((workspace) => workspace.workspaceId === workspaceId)) {
      console.warn('dsh-workspace-browser: 工作区已不存在，无法新建会话。')
      return
    }
    try {
      startSession(workspaceId)
    } catch (error) {
      console.warn('dsh-workspace-browser: 无法在工作区中新建会话。', error)
    }
  }

  if (!wide) {
    return <>
      <style>{sidebarStyles}</style>
      <button
        className="wb-sidebar-rail"
        type="button"
        title="工作区浏览器（展开侧栏）"
        aria-label="工作区浏览器"
        onClick={openBrowser}
      >
        <PanelIcon size={18} />
      </button>
    </>
  }

  const count = items.length
  const loading = workspaceSnapshot.state === 'loading' || workspaceSnapshot.state === 'error'

  return <section ref={entryRef} className="wb-sidebar-entry" aria-label="工作区浏览器入口">
    <style>{sidebarStyles}</style>
    <style>{sidebarGroupStyles}</style>
    {switching && <div ref={overlay} popover="manual" className="wb-root wb-recent-layer">
      <style>{styles}</style>
      <QuickSwitch workspaces={targets.projects} sessions={targets.rows} visits={visits} status={switchStatus}
        onClose={() => setSwitching(false)}
        onStartSession={id => { setSwitching(false); startSessionIn(id) }}
        onSession={id => {
          setSwitching(false)
          if (targets.rows.some(row => row.id === id) && (globalPanelActive || id !== currentSessionId)) openSessionById(id)
        }}
        onWorkspace={id => {
          setSwitching(false)
          if (targets.projects.some(w => w.workspaceId === id)) showWorkspace(id)
        }} />
    </div>}
    <div className="wb-sidebar-entry-head">
      <span className="wb-sidebar-entry-title">工作区</span>
      <span className="wb-sidebar-entry-head-end">
        <span className="wb-sidebar-entry-count">
          {loading ? '读取中…' : `${count} 个`}
        </span>
        <button
          type="button"
          className="wb-sidebar-action wb-sidebar-entry-add"
          title="添加工作区"
          aria-label="添加工作区"
          onClick={addWorkspace}
        >
          <PlusIcon size={14} />
        </button>
      </span>
    </div>
    <div className="wb-sidebar-launch">
      <button className={`wb-sidebar-entry-primary${panelInfo.activePanelId === PANEL_ID ? ' is-active' : ''}`} type="button" aria-current={panelInfo.activePanelId === PANEL_ID ? 'page' : undefined} onClick={openBrowser}>
        <PanelIcon size={16} />
        <span>打开工作区浏览器</span>
      </button>
      {pendingCount > 0 && <button className="wb-pending-count" type="button"
        aria-label={`查看 ${pendingCount} 个待处理会话`} title={`查看 ${pendingCount} 个待处理会话`}
        onClick={() => { if (panelInfo.activePanelId === PANEL_ID || openBrowser()) requestPending() }}>
        {pendingCount}
      </button>}
    </div>

    <div className={`wb-sidebar-sessions-wrap${sessionsScroll.scrollable ? ' is-scrollable' : ''}${sessionsScroll.atEnd ? ' is-at-end' : ''}`}>
      <div ref={sessionsRef} className="wb-sidebar-sessions" aria-label="已打开会话">
        <div className="wb-sidebar-sessions-head">
        <span>已打开会话</span>
        <span>{visibleIds.length} 项</span>
        <button type="button" className="wb-shortcut-button wb-history" aria-label="最近打开" aria-haspopup="dialog"
          title="查看最近打开的会话，或搜索工作区与会话" onClick={() => setSwitching(true)}>
          <HistoryIcon size={15} /><span>最近打开</span>
        </button>
        <CardMenu label="管理快捷入口" floating>{run => <>
          <button type="button" role="menuitem" onClick={() => run(() => fold(groups.map(g => groupKey(g.workspaceId)), true))}><ArrowUpIcon />全部折叠</button>
          <button type="button" role="menuitem" onClick={() => run(() => fold(groups.map(g => groupKey(g.workspaceId)), false))}><ArrowDownIcon />全部展开</button>
          <div role="separator" />
          <button type="button" role="menuitem" disabled={!others.length} onClick={() => run(() => clear(others, '移除当前会话以外的全部未归档快捷入口，含限额隐藏项'))}><CloseIcon />移除其他快捷入口</button>
          <button type="button" role="menuitem" disabled={!past.length} onClick={() => run(() => clear(past, '清理归档快捷记录，取消归档后不再自动显示'))}><TrashIcon />清理归档快捷记录</button>
        </>}</CardMenu>
      </div>
      {groups.length === 0 && <p className="wb-sidebar-empty">进入会话后会显示在这里</p>}
      {groups.map((group) => {
        const groupLabel = group.title.trim() === '' ? '未命名工作区' : group.title
        const workspaceId = group.workspaceId
        const key = groupKey(workspaceId)
        const folded = collapsed.has(key)
        return <section className="wb-sidebar-group" key={key}>
          <div className="wb-sidebar-group-head">
            <h3 className="wb-sidebar-group-title" title={group.path ?? groupLabel}>
              <button className="wb-sidebar-group-toggle" type="button" aria-expanded={!folded}
                aria-label={`${folded ? '展开' : '折叠'}「${groupLabel}」，${group.ids.length} 项`} onClick={() => fold(key, !folded)}>
                <ChevronDownIcon size={12} />
              </button>
              {workspaceId === undefined ? <span className="wb-group-label">{groupLabel}</span> :
                <button type="button" className="wb-group-label" aria-label={`打开「${groupLabel}」工作区详情`}
                  title={`打开工作区详情：${group.path ?? groupLabel}`} onClick={() => showWorkspace(workspaceId)}>{groupLabel}</button>}
              <span className="wb-group-count">{group.ids.length}</span>
            </h3>
            <button className="wb-sidebar-action wb-group-clear" type="button"
              aria-label={`移除「${groupLabel}」的 ${group.ids.length} 个快捷入口`}
              title="仅移除此组快捷入口，不会关闭或删除会话"
              onClick={() => openedSessions.removeMany(group.ids)}>
              <CloseIcon size={14} />
            </button>
            {workspaceId !== undefined && <button
              type="button"
              className="wb-sidebar-action wb-sidebar-group-add"
              title={`在「${groupLabel}」中新建会话`}
              aria-label={`在「${groupLabel}」中新建会话`}
              onClick={() => startSessionIn(workspaceId)}
            >
              <PlusIcon size={14} />
            </button>}
          </div>
          {!folded && group.ids.map((id) => {
            const session = sessionsById[id]
            if (!session) return null
            const isCurrent = isCurrentSidebarSession(id, currentSessionId, globalPanelActive)
            const badge = badgeFor(id, sessionSnapshot, statusSnapshot)
            const rowTitle = sessionRowTitle(session)
            return <div className={`wb-sidebar-session${isCurrent ? ' is-current' : ''}`} key={id}>
              <SessionOpenButton
                label={`${rowTitle}，${badge.label}`}
                name={rowTitle}
                current={isCurrent}
                badge={badge}
                menuTarget={session.blank === true ? undefined : {
                  kind: 'session',
                  value: { sessionId: id, displayTitle: session.title ?? '' },
                }}
                useContextMenu={useContextMenu}
                onOpen={() => openSessionById(id)}
              />
              <button
                type="button"
                className="wb-sidebar-action wb-sidebar-session-remove"
                aria-label={`从已打开会话中移除：${rowTitle}`}
                title="仅移除此快捷入口，不会关闭或删除会话"
                onClick={() => openedSessions.remove(id)}
              >
                <CloseIcon size={14} />
              </button>
            </div>
          })}
        </section>
      })}
      </div>
    </div>
  </section>
}

/** Dependencies of the shadow controller, injectable for tests. */
export interface SidebarControllerDeps {
  readonly slots: PluginRuntime['slots']
  /** Foreground preference reader. */
  readonly readPreferences: () => BrowserPreferences
  /** Foreground subscription; the local event fires in this tab too. */
  readonly subscribePreferences: (listener: (preferences: BrowserPreferences) => void) => () => void
  /**
   * Correct the preference when the shadow cannot be installed.
   *
   * Optional so tests can observe the failure path without a storage layer.
   */
  readonly writePreferences?: (patch: Partial<BrowserPreferences>) => void
  /** Component registered for the slot while the preference is on. */
  readonly component: unknown
}

function asDisposer(value: unknown): () => void {
  return typeof value === 'function' ? value as () => void : () => {}
}

/**
 * Keep the shadow registration in step with the preference.
 *
 * Returns a disposer that removes both the subscription and any live entry.
 * Registering when the preference is already on happens synchronously, so the
 * shadow is in place before the sidebar's first render; if another plugin
 * already occupies this priority the native tree is kept and a warning is
 * logged rather than taking the sidebar down.
 */
export function createSidebarController(deps: SidebarControllerDeps): () => void {
  let disposeEntry: (() => void) | undefined
  let disposed = false

  // The event carries the new preferences. Using it (rather than re-reading
  // storage) keeps this working when the browser refused the write and the
  // panel is running memory-only.
  const sync = (preferences?: BrowserPreferences) => {
    if (disposed) return
    const current = preferences ?? deps.readPreferences()
    const enabled = current.simplifySidebar === true
    if (enabled && !disposeEntry) {
      try {
        disposeEntry = asDisposer(deps.slots.register(
          { name: 'sidebar.workspaces', priority: SHADOW_PRIORITY },
          deps.component,
        ))
      } catch (error) {
        console.warn('dsh-workspace-browser: 简化侧栏未启用，保留原生会话树。', error)
        // Leaving the toggle checked while the native tree is still in place
        // would be a silent lie; switch it back off so the panel reflects what
        // is actually rendered.
        deps.writePreferences?.({ simplifySidebar: false })
      }
      return
    }
    if (!enabled && disposeEntry) {
      const dispose = disposeEntry
      disposeEntry = undefined
      dispose()
    }
  }

  sync()
  const unsubscribe = deps.subscribePreferences((preferences) => sync(preferences))
  return () => {
    disposed = true
    unsubscribe()
    const dispose = disposeEntry
    disposeEntry = undefined
    dispose?.()
  }
}

/**
 * Install the declaration-aware shadow.
 *
 * `slots.inject` runs the callback once per declaration lifetime of
 * `sidebar.workspaces`; its returned disposer tears the controller down when
 * the declaring sidebar unloads. Plugin unload cancels the pending wait and
 * removes any contribution.
 */
export function installSidebarEntry(runtime: PluginRuntime): void {
  runtime.slots.inject('sidebar.workspaces', () => {
    const opened = createOpenedSessionController(runtime.sessions.list)
    const disposeSidebar = createSidebarController({
      slots: runtime.slots,
      readPreferences: () => loadBrowserPreferences(browserPreferenceStorage()),
      subscribePreferences: subscribeBrowserPreferences,
      writePreferences: updateBrowserPreferences,
      component: (props: SidebarEntryOwnerProps) => <CompactSidebarEntry
        {...props}
        layout={runtime.layout}
        sessionStatus={runtime.uiSession.sessionStatus}
        workspaces={workspaceCatalog(runtime.workspaces)}
        sessions={runtime.sessions.list}
        openSession={(sessionId) => runtime.uiWorkspace.openSession(sessionId)}
        startSession={(workspaceId) => runtime.uiWorkspace.startSession(workspaceId)}
        openedSessions={opened.store}
      />,
    })
    return () => {
      disposeSidebar()
      opened.dispose()
    }
  })
}

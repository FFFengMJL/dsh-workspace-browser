/**
 * Presentational cards for the workspace grid and the session list.
 *
 * These components hold no state beyond a card's own overflow menu and call no
 * services: the browser passes already-derived data and callbacks, which keeps
 * interaction wiring and snapshot derivation in one place
 * (`WorkspaceBrowser.tsx`).
 */
import React, { useEffect, useRef, useState } from 'react'
import { BLANK_SESSION_HINT, sessionRowActionsLocked, sessionRowTitle, type sessionBadgeState, type SessionRecord, type WorkspaceRecord } from '../logic.js'
import { ArchiveIcon, ArrowDownIcon, ArrowUpIcon, CopyIcon, EyeOffIcon, ForkIcon, MoreIcon, PencilIcon, PinIcon, PlusIcon, TrashIcon } from './icons.js'

/** Session actions the browser exposes on every row. */
export type SessionAction = 'pin' | 'archive' | 'fork' | 'copy'

export interface WorkspaceCardProps {
  workspace: WorkspaceRecord
  singleColumn: boolean
  /** Sessions currently visible under the active filters (not the raw total). */
  sessionCount: number
  activity: { pending: number; running: number; completed: number }
  pinned: boolean
  /** Up/down reordering is only meaningful in registry (manual) order. */
  manualOrder: boolean
  /** Registry neighbours; false disables that direction in the menu. */
  canMoveUp: boolean
  canMoveDown: boolean
  onOpen(): void
  onContextMenu?: React.MouseEventHandler<HTMLButtonElement>
  onTogglePin(): void
  onHide(): void
  onMove(delta: -1 | 1): void
  onRename(): void
  onDelete(): void
  onStartSession(): void
}

export function CardMenu({ label, disabled, children, floating = false }: {
  label: string
  floating?: boolean
  disabled?: boolean
  children: (run: (action: () => void) => void) => React.ReactNode
}): React.JSX.Element {
  const [menuOpen, setMenuOpen] = useState(false)
  const moreRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const startAtEnd = useRef(false)

  // A pointer outside both the trigger and the menu dismisses it. The menu is
  // not a modal: it never traps focus, so page scrolling stays usable.
  useEffect(() => {
    if (!menuOpen) return
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node
      if (menuRef.current?.contains(target) || moreRef.current?.contains(target)) return
      setMenuOpen(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [menuOpen])

  React.useLayoutEffect(() => {
    const menu = menuRef.current
    const trigger = moreRef.current
    if (!menuOpen || !trigger || !menu) return
    if (disabled) { setMenuOpen(false); return }
    // The sidebar scrolls and clips its children. A manual popover stays in
    // the document's top layer while React owns dismissal and focus.
    if (floating && typeof menu.showPopover === 'function' && !menu.matches(':popover-open')) menu.showPopover()
    // Keep the popup inside the host's scrollport, not just the window.
    const place = () => {
      const anchor = trigger.getBoundingClientRect()
      if (floating) {
        const below = window.innerHeight - anchor.bottom - 12
        const above = anchor.top - 12
        menu.style.maxHeight = `${Math.max(0, below, above)}px`
        menu.style.left = `${Math.max(6, Math.min(anchor.right, window.innerWidth - 6) - menu.offsetWidth)}px`
        menu.style.top = `${below >= menu.offsetHeight || below >= above ? anchor.bottom + 6 : anchor.top - 6 - menu.offsetHeight}px`
        return
      }
      let top = 0, bottom = window.innerHeight, left = 0, right = window.innerWidth
      for (let node = trigger.parentElement; node; node = node.parentElement) {
        const style = getComputedStyle(node)
        if (!/(auto|scroll|hidden|clip)/.test(style.overflowY || style.overflow)) continue
        const box = node.getBoundingClientRect()
        top = Math.max(top, box.top)
        bottom = Math.min(bottom, box.bottom)
        left = Math.max(left, box.left)
        right = Math.min(right, box.right)
      }
      const above = anchor.top - top - 6
      const below = bottom - anchor.bottom - 6
      menu.dataset.side = below >= above ? 'below' : 'above'
      menu.style.maxHeight = `${Math.max(0, above, below)}px`
      menu.style.maxWidth = `${Math.max(0, Math.min(232, right - left - 8))}px`
      const x = Math.min(right - 4, Math.max(left + 4 + menu.offsetWidth, anchor.right))
      menu.style.right = `${anchor.right - x}px`
    }
    place()
    const items = menu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])')
    items[startAtEnd.current ? items.length - 1 : 0]?.focus()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [menuOpen, disabled, floating])

  /**
   * Close the menu, put focus back on the trigger, then run the action.
   *
   * Focusing the trigger *before* the dialog opens is deliberate: the dialog
   * shell records the active element and restores it on close, so the user
   * lands back on the More button instead of a detached menu item.
   */
  const run = (action: () => void) => {
    moreRef.current?.focus()
    setMenuOpen(false)
    action()
  }

  const handleMenuKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      setMenuOpen(false)
      moreRef.current?.focus()
      return
    }
    if (event.key === 'Tab') {
      // Tabbing leaves the menu; the browser's normal order continues.
      moreRef.current?.focus()
      setMenuOpen(false)
      return
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') return
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])') ?? [])
    if (items.length === 0) return
    event.preventDefault()
    const index = items.indexOf(document.activeElement as HTMLButtonElement)
    if (event.key === 'Home') items[0].focus()
    else if (event.key === 'End') items[items.length - 1].focus()
    else if (event.key === 'ArrowDown') items[index < 0 ? 0 : (index + 1) % items.length].focus()
    else items[index <= 0 ? items.length - 1 : index - 1].focus()
  }

  return <div className={floating ? 'wb-shortcut-anchor' : 'wb-menu-anchor'}>
    <button ref={moreRef} className={floating ? 'wb-shortcut-button' : 'wb-icon-button'} type="button" disabled={disabled}
      aria-haspopup="menu" aria-expanded={menuOpen} aria-label={floating ? label : `${label} 的更多操作`} title={floating ? `更多操作：${label}` : '更多操作'}
      onKeyDown={event => {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
        event.preventDefault()
        startAtEnd.current = event.key === 'ArrowUp'
        setMenuOpen(true)
      }}
      onClick={() => { startAtEnd.current = false; setMenuOpen(open => !open) }}
    ><MoreIcon /></button>
    {menuOpen && <div ref={menuRef} className={floating ? 'wb-shortcut-menu' : 'wb-menu'} popover={floating ? 'manual' : undefined} role="menu" aria-label={floating ? label : `${label} 的操作`} onKeyDown={handleMenuKeyDown}>
      {children(run)}
    </div>}
  </div>
}

export function WorkspaceCard({
  workspace, singleColumn, sessionCount, activity, pinned, manualOrder, canMoveUp, canMoveDown,
  onOpen, onContextMenu, onTogglePin, onHide, onMove, onRename, onDelete, onStartSession,
}: WorkspaceCardProps): React.JSX.Element {
  const moveHint = manualOrder ? undefined : '切换到“手动顺序”后可调整顺序'
  const moveUpDisabled = !manualOrder || !canMoveUp
  const moveDownDisabled = !manualOrder || !canMoveDown

  return <article className="wb-workspace" data-wb-project={workspace.workspaceId}>
    <button className="wb-workspace-open" type="button" onClick={onOpen} onContextMenu={onContextMenu} title={workspace.title}>
      <span className="wb-workspace-title">{workspace.title}</span>
      <span className="wb-workspace-path" title={workspace.directories?.join('\n') ?? workspace.path}><bdi dir="ltr">{workspace.path}</bdi></span>
      <span className="wb-workspace-summary">
        <span className="wb-workspace-count">{sessionCount} 个会话</span>
        {workspace.directories && workspace.directories.length > 1 && <span>{workspace.directories.length} 个目录</span>}
        {!!workspace.unavailable?.length && <strong data-status="pending">目录不可用</strong>}
        {activity.pending > 0 && <strong data-status="pending">{activity.pending} 待处理</strong>}
        {activity.running > 0 && <span data-status="running">{activity.running} 运行中</span>}
        {activity.completed > 0 && <span data-status="completed">{activity.completed} 刚完成</span>}
      </span>
    </button>
    <div className="wb-workspace-controls">
      <button
        className="wb-icon-button"
        type="button"
        aria-label={pinned ? '取消置顶工作区' : '置顶工作区'}
        aria-pressed={pinned}
        title={pinned ? '取消置顶' : '置顶'}
        onClick={onTogglePin}
      ><PinIcon filled={pinned} /></button>
      <button className="wb-card-session" type="button" onClick={onStartSession} title="在此工作区开始新会话">
        <PlusIcon />
        <span>新会话</span>
      </button>
      <span className="wb-controls-spacer" />
      {singleColumn ? <>
        <button type="button" className="wb-icon-button" title="隐藏工作区" aria-label="隐藏工作区" onClick={onHide}><EyeOffIcon /></button>
        <button type="button" className="wb-icon-button" title="重命名工作区" aria-label="重命名工作区" onClick={onRename}><PencilIcon /></button>
        <button type="button" className="wb-icon-button" title={moveHint ?? (canMoveUp ? '上移' : '已经是第一个工作区')} aria-label="上移" disabled={moveUpDisabled} onClick={() => onMove(-1)}><ArrowUpIcon /></button>
        <button type="button" className="wb-icon-button" title={moveHint ?? (canMoveDown ? '下移' : '已经是最后一个工作区')} aria-label="下移" disabled={moveDownDisabled} onClick={() => onMove(1)}><ArrowDownIcon /></button>
        <button type="button" className="wb-icon-button wb-danger-link" title="删除工作区（仅移除注册）" aria-label="删除工作区" onClick={onDelete}><TrashIcon /></button>
      </> : <CardMenu label={workspace.title}>{run => <>
        <button type="button" role="menuitem" className="wb-menu-item" onClick={() => run(onHide)}>
          <EyeOffIcon /><span>隐藏</span>
        </button>
        <button type="button" role="menuitem" className="wb-menu-item" onClick={() => run(onRename)}>
          <PencilIcon /><span>重命名</span>
        </button>
        <button
          type="button"
          role="menuitem"
          className="wb-menu-item"
          disabled={moveUpDisabled}
          title={moveHint ?? (canMoveUp ? undefined : '已经是第一个工作区')}
          onClick={() => run(() => onMove(-1))}
        >
          <ArrowUpIcon /><span>上移</span>
        </button>
        <button
          type="button"
          role="menuitem"
          className="wb-menu-item"
          disabled={moveDownDisabled}
          title={moveHint ?? (canMoveDown ? undefined : '已经是最后一个工作区')}
          onClick={() => run(() => onMove(1))}
        >
          <ArrowDownIcon /><span>下移</span>
        </button>
        <div className="wb-menu-separator" role="separator" />
        <button type="button" role="menuitem" className="wb-menu-item wb-menu-danger" onClick={() => run(onDelete)}>
          <TrashIcon /><span>删除工作区</span>
        </button>
        {!manualOrder && <p className="wb-menu-note">切换为“手动顺序”后可上下移动。</p>}
      </>}</CardMenu>}
    </div>
  </article>
}

// One timer across all mounted activity labels, released with the last row.
const tickListeners = new Set<() => void>()
let clock: ReturnType<typeof setInterval> | undefined
function subscribeClock(notify: () => void): () => void {
  tickListeners.add(notify)
  clock ??= setInterval(() => { for (const tick of tickListeners) tick() }, 60_000)
  return () => {
    tickListeners.delete(notify)
    if (!tickListeners.size) {
      clearInterval(clock)
      clock = undefined
    }
  }
}
const minuteSnapshot = () => Math.floor(Date.now() / 60_000)

function activityLabel(date: Date, now: Date): string {
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000)
  if (minutes >= 0 && minutes < 60) return minutes === 0 ? '刚刚' : `${minutes} 分钟前`
  const pad = (value: number) => String(value).padStart(2, '0')
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`
  if (date.toDateString() === now.toDateString()) return `今天 ${time}`
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (date.toDateString() === yesterday.toDateString()) return `昨天 ${time}`
  const month = date.getMonth() + 1
  if (date.getFullYear() === now.getFullYear()) return `${month} 月 ${date.getDate()} 日 ${time}`
  return `${date.getFullYear()}-${pad(month)}-${pad(date.getDate())}`
}

function ActivityTime({ updatedAt }: { updatedAt: number }): React.JSX.Element {
  React.useSyncExternalStore(subscribeClock, minuteSnapshot, minuteSnapshot)
  const date = new Date(updatedAt)
  if (!updatedAt || !Number.isFinite(date.getTime())) return <span>时间未知</span>
  return <time dateTime={date.toISOString()} title={`最近活动：${date.toLocaleString()}`}>{activityLabel(date, new Date())}</time>
}

export interface SessionRowProps {
  session: SessionRecord
  badge?: ReturnType<typeof sessionBadgeState>
  archived: boolean
  pinned: boolean
  /** True while an action for this row is in flight. */
  busy: boolean
  /** Parent label for delegated sessions; already resolved to title or id. */
  parentLabel?: string
  onOpen(): void
  onAction(action: SessionAction): void
  onRename(): void
}

export function SessionRow({
  session,
  badge,
  archived,
  pinned,
  busy,
  parentLabel,
  onOpen,
  onAction,
  onRename,
}: SessionRowProps): React.JSX.Element {
  const delegated = session.origin === 'subagent'
  const title = sessionRowTitle(session)
  // A provisional session has no conversation to rename or fork yet, so those
  // two controls stay off; opening it is exactly how the user resumes the draft.
  const locked = sessionRowActionsLocked(session)
  const pinLabel = pinned ? '取消置顶' : '置顶'
  const archiveLabel = archived ? '取消归档' : '归档'
  const stateLabel = badge ? (badge.kind === 'idle' ? '' : badge.label) : session.running ? '运行中' : ''
  return <article className={session.blank === true ? 'wb-session wb-session-blank' : 'wb-session'} data-archived={archived}>
    <button className="wb-session-open" type="button" onClick={onOpen} title={archived ? `取消归档并打开：${title}` : session.displayTitle}>
      <span className="wb-session-heading">
        {archived && <span className="wb-badge wb-badge-archived">已归档</span>}
        <span className="wb-session-title">{title}</span>
        {session.blank === true && <span className="wb-badge" title="尚未开始对话的新会话">{BLANK_SESSION_HINT}</span>}
        {delegated && <span className="wb-badge" title="由父会话委派创建的子代理会话">子代理</span>}
        {!archived && stateLabel && <span className="wb-badge wb-badge-live" data-status={badge?.kind === 'approval' || badge?.kind === 'question' ? 'pending' : badge?.kind ?? 'running'}>{stateLabel}</span>}
      </span>
      <span className="wb-session-meta">
        <ActivityTime updatedAt={session.updatedAt} />
        {pinned ? ' · 已置顶' : ''}
        {delegated && parentLabel ? ` · 父会话 ${parentLabel}` : ''}
      </span>
    </button>
    <div className="wb-session-actions" aria-label="会话操作">
      <button type="button" aria-pressed={pinned} title={pinLabel} aria-label={pinLabel} disabled={busy} onClick={() => onAction('pin')}>
        <PinIcon filled={pinned} /><span>{pinLabel}</span>
      </button>
      <button type="button" data-action={archived ? 'restore' : 'archive'} title={archiveLabel} aria-label={archiveLabel} disabled={busy} onClick={() => onAction('archive')}>
        <ArchiveIcon restore={archived} /><span>{archiveLabel}</span>
      </button>
      <button type="button" data-action="copy" title="复制会话 ID" aria-label="复制会话 ID" disabled={busy} onClick={() => onAction('copy')}>
        <CopyIcon /><span>复制 ID</span>
      </button>
      <button type="button" data-action="fork" title={archived ? '请先取消归档' : locked ? '新会话开始对话后才能分叉' : '分叉会话'} aria-label="分叉会话" disabled={busy || locked || archived} onClick={() => onAction('fork')}>
        <ForkIcon /><span>分叉</span>
      </button>
      <button type="button" title={locked ? '新会话开始对话后才能重命名' : '重命名'} aria-label="重命名" disabled={busy || locked} onClick={onRename}>
        <PencilIcon /><span>重命名</span>
      </button>
    </div>
  </article>
}

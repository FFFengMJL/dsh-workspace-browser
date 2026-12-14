import React, { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { SessionRecord, WorkspaceRecord } from '../logic.js'
import { buildQuickIndex, quickResults } from '../quickSearch.js'
import { moveActiveIndex } from '../workspaceSearch.js'
import { Dialog } from './dialogs.js'
import { FolderIcon, HistoryIcon, PlusIcon } from './icons.js'

interface QuickSwitchProps {
  workspaces: readonly WorkspaceRecord[]
  sessions: readonly SessionRecord[]
  visits: readonly string[]
  status?: string
  onWorkspace(id: string): void
  onStartSession?(workspaceId: string): void
  onSession(id: string): void
  onClose(): void
}

const styles = `
.wb-quick-search { width:100%; padding:12px; margin:6px 0 10px; border-radius:10px; border:1px solid var(--wb-border); background:var(--wb-surface); color:inherit; font:inherit }
.wb-quick-list { overflow:auto; overscroll-behavior:contain; max-height:45vh; margin:0 -6px; padding:0 6px; scrollbar-width:thin }
.wb-quick-row { display:flex; align-items:center; gap:6px }
.wb-quick-row .wb-quick-start { display:grid; place-items:center; flex:none; width:34px; height:34px; border-radius:9px; background:var(--wb-surface); border:1px solid var(--wb-border); cursor:pointer }
.wb-quick-row .wb-quick-start:is(:hover,:focus-visible):enabled { border-color:var(--wb-accent); background:color-mix(in srgb,var(--wb-accent) 12%,transparent) }
.wb-quick-list [role=option] { display:flex; flex:1; min-width:0; align-items:center; gap:10px; padding:10px; border-radius:10px; cursor:pointer }
.wb-quick-list [role=option]:hover { background:var(--wb-surface) }
.wb-quick-list [aria-selected=true] { background:color-mix(in srgb,var(--wb-accent) 13%,transparent); box-shadow:inset 3px 0 var(--wb-accent) }
.wb-quick-list svg { flex:none; color:var(--wb-accent) }
.wb-quick-copy { min-width:0; flex:1 }
.wb-quick-copy > * { display:block; overflow:hidden; white-space:nowrap; text-overflow:ellipsis }
.wb-quick-copy strong { font-size:14px; font-weight:550 }
.wb-quick-list small,.wb-quick-hint { color:var(--wb-muted); font-size:12px }
.wb-quick-heading { display:flex; justify-content:space-between; color:var(--wb-muted); font-size:12px; padding:8px 10px 4px }
.wb-quick-list [role=group] + [role=group] { margin-top:6px; border-top:1px solid var(--wb-border) }
.wb-quick-hint { margin-right:auto; align-self:center }
@media(max-width:440px){ .wb-quick-hint { display:none } }
`

export function QuickSwitch({ workspaces, sessions, visits, status, onWorkspace, onStartSession, onSession, onClose }: QuickSwitchProps): React.JSX.Element {
  const uid = useId()
  const [query, setQuery] = useState('')
  const index = useMemo(() => buildQuickIndex(workspaces, sessions), [workspaces, sessions])
  const results = useMemo(() => quickResults(index, visits, query), [index, visits, query])
  const recent = !query.trim()
  const split = results.findIndex(row => row.kind !== results[0].kind)
  const starts = split < 0 ? [0] : [0, split]
  const [selected, setSelected] = useState<string | undefined>(results[0]?.key)
  const active = results.findIndex(row => row.key === selected)
  const composing = useRef(false)
  const list = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (active >= 0) list.current?.querySelector('[aria-selected=true]')?.scrollIntoView?.({ block: 'nearest' })
    if (active === 0 && list.current) list.current.scrollTop = 0
  }, [active, selected, query])

  const choose = (i: number) => {
    const row = results[i]
    if (!row || composing.current) return
    if (row.kind === 'workspace') onWorkspace(row.id)
    else onSession(row.id)
  }
  const keyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (composing.current || event.nativeEvent.isComposing || event.keyCode === 229) {
      event.stopPropagation() // An IME Escape must not reach Dialog's document listener.
      return
    }
    if (!['ArrowDown', 'ArrowUp', 'Enter'].includes(event.key)) return
    event.preventDefault()
    event.stopPropagation()
    if (event.key === 'Enter') choose(active)
    else setSelected(results[moveActiveIndex(active, event.key === 'ArrowUp' ? -1 : 1, results.length)]?.key)
  }
  return <Dialog titleId={`${uid}-title`} title={<><HistoryIcon /> 最近打开</>} wide onClose={onClose} footer={<>
    <span className="wb-quick-hint">↑ ↓ 选择　Enter 打开　Esc 取消</span>
    <button type="button" onClick={onClose}>取消</button>
  </>}>
    <style>{styles}</style>
    <input className="wb-quick-search" role="combobox" aria-label="搜索工作区或会话" placeholder="搜索工作区或会话，支持拼音、路径和多个关键词"
      aria-controls={`${uid}-list`} aria-expanded="true" aria-autocomplete="list" autoComplete="off"
      aria-activedescendant={active >= 0 ? `${uid}-${active}` : undefined}
      value={query} onKeyDown={keyDown}
      onCompositionStart={() => { composing.current = true }} onCompositionEnd={() => { composing.current = false }}
      onChange={event => {
        setQuery(event.target.value)
        setSelected(quickResults(index, visits, event.target.value)[0]?.key)
      }} />
    <div ref={list} role="listbox" aria-label="切换目标" id={`${uid}-list`} className="wb-quick-list">
      {results.length > 0 && starts.map((start, group) => {
        const kind = results[start].kind
        const label = (recent ? '最近' : '') + (kind === 'workspace' ? '工作区' : '会话')
        const rows = results.slice(start, starts[group + 1])
        return <div role="group" key={kind} aria-label={label}>
          <div className="wb-quick-heading" aria-hidden="true"><strong>{label}</strong><span>{rows.length} 项</span></div>
          {rows.map((row, offset) => {
            const i = start + offset
            return <div key={row.key} className="wb-quick-row">
              <div id={`${uid}-${i}`} role="option" aria-selected={active === i}
                onMouseDown={event => event.preventDefault()} onClick={() => choose(i)}>
                {row.kind === 'workspace' ? <FolderIcon /> : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                  <path d="M7 4h10a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4H9l-5 3v-5a4 4 0 0 1-1-2V8a4 4 0 0 1 4-4Z" />
                </svg>}
                <span className="wb-quick-copy"><strong title={row.label}>{row.label}</strong><small title={row.detail}>{row.detail}</small></span>
              </div>
              {row.kind === 'workspace' && onStartSession && <button type="button" className="wb-quick-start"
                tabIndex={active === i ? 0 : -1}
                title={`在「${row.label}」中新建会话`} aria-label={`在「${row.label}」中新建会话 · ${row.detail}`}
                disabled={!!status} onClick={() => { if (!composing.current) onStartSession(row.id) }}>
                <PlusIcon />
              </button>}
            </div>
          })}
        </div>
      })}
    </div>
    {status ? <p role="status">{status}</p> : !results.length && <p role="status">{recent ? '暂无最近打开的记录，输入关键词搜索工作区或会话' : '没有匹配的工作区或会话'}</p>}
    {results.length > 0 && active < 0 && <p role="status">列表已更新，请重新选择</p>}
  </Dialog>
}

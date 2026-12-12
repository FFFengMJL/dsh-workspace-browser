import React, { useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { SessionRecord, WorkspaceRecord } from '../logic.js'
import { buildQuickIndex, quickResults } from '../quickSearch.js'
import { moveActiveIndex } from '../workspaceSearch.js'
import { Dialog } from './dialogs.js'
import { FolderIcon } from './icons.js'

interface QuickSwitchProps {
  workspaces: readonly WorkspaceRecord[]
  sessions: readonly SessionRecord[]
  visits: readonly string[]
  status?: string
  onWorkspace(id: string): void
  onSession(id: string): void
  onClose(): void
}

const styles = `
.wb-quick-search { width:100%; padding:12px; margin:6px 0 10px; border-radius:10px; border:1px solid var(--wb-border); background:var(--wb-surface); color:inherit; font:inherit }
.wb-quick-list { overflow:auto; overscroll-behavior:contain; max-height:45vh; margin:0 -6px; padding:0 6px; scrollbar-width:thin }
.wb-quick-list [role=option] { display:flex; align-items:center; gap:10px; padding:10px; border-radius:10px; cursor:pointer }
.wb-quick-list [role=option]:hover { background:var(--wb-surface) }
.wb-quick-list [aria-selected=true] { background:color-mix(in srgb,var(--wb-accent) 13%,transparent); box-shadow:inset 3px 0 var(--wb-accent) }
.wb-quick-list svg { flex:none; color:var(--wb-accent) }
.wb-quick-copy { min-width:0; flex:1 }
.wb-quick-copy > * { display:block; overflow:hidden; white-space:nowrap; text-overflow:ellipsis }
.wb-quick-copy strong { font-size:14px; font-weight:550 }
.wb-quick-list small,.wb-quick-hint { color:var(--wb-muted); font-size:12px }
.wb-quick-list > [role=option] > small { flex:none }
.wb-quick-hint { margin-right:auto; align-self:center }
@media(max-width:440px){ .wb-quick-hint { display:none } }
`

export function QuickSwitch({ workspaces, sessions, visits, status, onWorkspace, onSession, onClose }: QuickSwitchProps): React.JSX.Element {
  const uid = useId()
  const [query, setQuery] = useState('')
  const index = useMemo(() => buildQuickIndex(workspaces, sessions), [workspaces, sessions])
  const results = useMemo(() => quickResults(index, visits, query), [index, visits, query])
  const [selected, setSelected] = useState<string | undefined>(results[0]?.key)
  const active = results.findIndex(row => row.key === selected)
  const composing = useRef(false)
  const list = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (active >= 0) list.current?.children[active]?.scrollIntoView?.({ block: 'nearest' })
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
  return <Dialog titleId={`${uid}-title`} title="快速切换" wide onClose={onClose} footer={<>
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
      {results.map((row, i) => <div key={row.key} id={`${uid}-${i}`} role="option" aria-selected={active === i}
        onMouseDown={event => event.preventDefault()} onClick={() => choose(i)}>
        {row.kind === 'workspace' ? <FolderIcon /> : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="M7 4h10a4 4 0 0 1 4 4v6a4 4 0 0 1-4 4H9l-5 3v-5a4 4 0 0 1-1-2V8a4 4 0 0 1 4-4Z" />
        </svg>}
        <span className="wb-quick-copy"><strong title={row.label}>{row.label}</strong><small title={row.detail}>{row.detail}</small></span>
        <small>{row.kind === 'workspace' ? '工作区' : !query.trim() && visits.includes(row.id) ? '最近访问' : '会话'}</small>
      </div>)}
    </div>
    {status ? <p role="status">{status}</p> : !results.length && <p role="status">没有匹配的工作区或会话</p>}
    {results.length > 0 && active < 0 && <p role="status">列表已更新，请重新选择</p>}
  </Dialog>
}

import React, { useMemo } from 'react'
import { filterSessionIds, type ArchivedFilter, type SessionFilterOptions } from '../logic.js'

export const toolbarStyles: string = `
.wb-header .wb-title-row { min-height: 42px; gap: 10px; }
.wb-header .wb-title { flex: 1 1 220px; }
.wb-header .wb-title-row h1 { font-size: 21px; margin: 0; letter-spacing: -.02em; }
.wb-header .wb-back { border: 0; background: transparent; color: var(--wb-muted); padding: 6px 0; font-size: 14px; }
.wb-header .wb-back:hover { color: inherit; text-decoration: underline; }
.wb-header .wb-back::after { content: '/'; margin-left: 10px; }
.wb-header .wb-path { display: flex; gap: 4px; align-items: center; margin: 2px 0 0; }
.wb-header .wb-path span { direction: rtl; text-align: left; text-overflow: ellipsis; overflow: hidden; white-space: nowrap; }
.wb-head-actions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); width: min(100%, 240px); gap: 8px; margin-left: auto; }
.wb-head-actions button { display: inline-flex; align-items: center; justify-content: center; gap: 5px; margin: 0; min-height: 36px; white-space: nowrap; padding: 6px; font-size: 14px; line-height: 1.4; font-weight: 600; }
.wb-head-actions .wb-secondary { background: color-mix(in srgb, var(--wb-accent) 10%, transparent); border-color: color-mix(in srgb, var(--wb-accent) 42%, transparent); }
.wb-head-actions .wb-secondary svg, .wb-header .wb-filter-toggle > svg:first-child { color: color-mix(in srgb, var(--wb-accent) 72%, currentColor); }
.wb-head-actions .wb-secondary:hover { background: color-mix(in srgb, var(--wb-accent) 20%, transparent); }
@container wb-header (max-width: 215px) { .wb-head-actions { grid-template-columns: 1fr; } }
.wb-header .wb-toolbar { display: flex; flex-wrap: wrap; margin-top: 12px; }
.wb-header .wb-search { flex: 1 1 180px; }
.wb-segments { display: inline-flex; flex-wrap: wrap; gap: 2px; padding: 3px; border: 1px solid var(--wb-border); background: var(--wb-surface); border-radius: 9px; }
.wb-segments button, .wb-path button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 0 8px; min-height: 30px; border: none; background: transparent; color: var(--wb-muted); font: inherit; font-size: 12px; border-radius: 6px; cursor: pointer; }
.wb-path button { min-height: 24px; padding: 4px; flex: none; }
.wb-segments button:hover, .wb-path button:hover { background: var(--wb-surface); color: inherit; }
.wb-segments button[aria-pressed=true] { color: inherit; background: color-mix(in srgb, var(--wb-accent) 16%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--wb-accent) 42%, transparent); }
.wb-segments span { font-variant-numeric: tabular-nums; opacity: .85; }
@container wb-header (max-width: 910px) { .wb-header .wb-search { flex-basis: 100%; } }
@container wb-header (max-width: 560px) {
  .wb-header .wb-title { flex-basis: 100%; }
  .wb-header .wb-back::after { content: none; }
  .wb-head-actions { margin-left: 0; }
  .wb-header .wb-toolbar { gap: 6px; }
  .wb-segments[aria-label=归档筛选] { flex-basis: 100%; }
  .wb-segments[aria-label=归档筛选] button { flex: auto; }
}
`

export function ArchiveSegments({ filter, onChange }: {
  filter: SessionFilterOptions
  onChange: (value: ArchivedFilter) => void
}): React.JSX.Element {
  const { ids, owners, sessionsById, archivedIds, pinnedIds, selection, showBlankSessions, showSubagents, query } = filter
  const counts = useMemo(() => {
    const visible = filterSessionIds({ ids, owners, sessionsById, archivedIds, pinnedIds, selection, showBlankSessions, showSubagents, query, archivedFilter: 'all' })
    const archived = visible.filter(id => archivedIds.has(id)).length
    return { active: visible.length - archived, archived, all: visible.length }
  }, [ids, owners, sessionsById, archivedIds, pinnedIds, selection, showBlankSessions, showSubagents, query])
  return <div className="wb-segments" role="group" aria-label="归档筛选">
    {([['active', '未归档'], ['archived', '已归档'], ['all', '全部']] as const).map(([value, label]) =>
      <button key={value} type="button" aria-pressed={filter.archivedFilter === value} onClick={() => onChange(value)}>
        {label} <span>{counts[value]}</span>
      </button>)}
  </div>
}

export function LayoutSegments({ list, onChange }: { list: boolean; onChange(value: boolean): void }): React.JSX.Element {
  return <div className="wb-segments" role="group" aria-label="工作区布局">
    {(['网格视图', '列表视图'] as const).map((name, i) =>
      <button key={name} type="button" title={name} aria-label={name} aria-pressed={list === Boolean(i)} onClick={() => onChange(Boolean(i))}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d={i ? 'M4 5h1m4 0h11M4 12h1m4 0h11M4 19h1m4 0h11' : 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'} />
        </svg>
      </button>)}
  </div>
}
